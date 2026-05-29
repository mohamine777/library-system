const pool = require('../config/db');

// Helper to get fallback books (top rated / random highly rated)
async function getFallbackBooks() {
    try {
        const result = await pool.query(`
            SELECT b.*, 
                   COALESCE(ROUND(AVG(r.rating), 1), 0)::float as average_rating, 
                   COUNT(r.id)::int as reviews_count 
            FROM books b
            LEFT JOIN reviews r ON b.id = r.book_id
            WHERE b.is_deleted = false
            GROUP BY b.id
            ORDER BY average_rating DESC, reviews_count DESC, RANDOM()
            LIMIT 3
        `);
        return result.rows;
    } catch (error) {
        console.error('Error fetching fallback books:', error);
        return [];
    }
}

// POST /api/recommendations - Get AI recommendations
const getRecommendations = async (req, res) => {
    try {
        const { userId } = req.body;
        const apiKey = process.env.ANTHROPIC_API_KEY;

        // If user is not logged in or no API key, instantly return fallback
        if (!userId || !apiKey) {
            console.log('No user ID or ANTHROPIC_API_KEY. Using fallback recommendations.');
            const fallback = await getFallbackBooks();
            return res.json({ success: true, data: fallback, source: 'fallback' });
        }

        // 1. Fetch user's purchased book categories
        const categoriesResult = await pool.query(
            `SELECT DISTINCT b.category 
             FROM order_items oi 
             JOIN orders o ON oi.order_id = o.id 
             JOIN books b ON oi.book_id = b.id 
             WHERE o.user_id = $1 AND o.status != 'Cancelled' AND b.category IS NOT NULL AND b.category != ''`,
            [userId]
        );

        const purchasedCategories = categoriesResult.rows.map(row => row.category);

        if (purchasedCategories.length === 0) {
            console.log('User has no purchased categories. Using fallback.');
            const fallback = await getFallbackBooks();
            return res.json({ success: true, data: fallback, source: 'fallback' });
        }

        // 2. Fetch available books list (titles + categories)
        const booksResult = await pool.query(
            `SELECT title, category FROM books WHERE is_deleted = false`
        );
        
        const availableBooks = booksResult.rows;
        if (availableBooks.length === 0) {
            return res.json({ success: true, data: [], source: 'empty' });
        }

        // Prepare available books string for prompt
        const booksListString = availableBooks.map(b => `"${b.title}" (Category: ${b.category || 'General'})`).join(', ');
        const categoriesString = purchasedCategories.join(', ');

        const prompt = `The user has purchased books in these categories: [${categoriesString}]. 
From our available books list: [${booksListString}], 
recommend 3 books they would most likely enjoy. 
Return ONLY a JSON array of book titles.`;

        // 3. Make HTTP request to Anthropic Claude API
        let recommendedTitles = [];
        try {
            const response = await fetch('https://api.anthropic.com/v1/messages', {
                method: 'POST',
                headers: {
                    'x-api-key': apiKey,
                    'anthropic-version': '2023-06-01',
                    'content-type': 'application/json'
                },
                body: JSON.stringify({
                    model: 'claude-3-5-sonnet-20241022',
                    max_tokens: 300,
                    temperature: 0.2,
                    system: 'You are a precise library assistant. You must return ONLY a raw JSON array of string titles matching exactly titles from the available books list, e.g. ["Title 1", "Title 2"]. Do not write markdown tags, do not write ```json, do not write explanations. Just return the JSON array.',
                    messages: [
                        { role: 'user', content: prompt }
                    ]
                })
            });

            if (!response.ok) {
                throw new Error(`Anthropic API responded with status ${response.status}`);
            }

            const responseData = await response.json();
            const textContent = responseData.content[0].text.trim();
            console.log('🤖 AI Recommendations Raw Response:', textContent);

            // Clean response to parse JSON safely
            let cleanedText = textContent;
            if (cleanedText.startsWith('```json')) {
                cleanedText = cleanedText.substring(7, cleanedText.length - 3).trim();
            } else if (cleanedText.startsWith('```')) {
                cleanedText = cleanedText.substring(3, cleanedText.length - 3).trim();
            }

            recommendedTitles = JSON.parse(cleanedText);
        } catch (apiError) {
            console.error('❌ Claude API failed. Silently falling back to top rated books:', apiError);
            const fallback = await getFallbackBooks();
            return res.json({ success: true, data: fallback, source: 'fallback' });
        }

        if (!Array.isArray(recommendedTitles) || recommendedTitles.length === 0) {
            console.warn('AI did not return a valid array. Using fallback.');
            const fallback = await getFallbackBooks();
            return res.json({ success: true, data: fallback, source: 'fallback' });
        }

        // 4. Fetch matched books from DB
        const matchedBooksResult = await pool.query(
            `SELECT b.*, 
                    COALESCE(ROUND(AVG(r.rating), 1), 0)::float as average_rating, 
                    COUNT(r.id)::int as reviews_count 
             FROM books b 
             LEFT JOIN reviews r ON b.id = r.book_id 
             WHERE b.is_deleted = false AND b.title = ANY($1) 
             GROUP BY b.id 
             LIMIT 3`,
            [recommendedTitles]
        );

        let finalBooks = matchedBooksResult.rows;

        // If we didn't match all 3, fill in with fallback books to guarantee 3 recommendations
        if (finalBooks.length < 3) {
            const fallback = await getFallbackBooks();
            for (const fallbackBook of fallback) {
                if (finalBooks.length >= 3) break;
                if (!finalBooks.some(b => b.id === fallbackBook.id)) {
                    finalBooks.push(fallbackBook);
                }
            }
        }

        res.json({ success: true, data: finalBooks.slice(0, 3), source: 'ai' });
    } catch (error) {
        console.error('Error generating AI recommendations:', error);
        const fallback = await getFallbackBooks();
        res.json({ success: true, data: fallback, source: 'fallback' });
    }
};

module.exports = { getRecommendations };
