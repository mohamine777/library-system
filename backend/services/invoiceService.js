const PDFDocument = require('pdfkit');

function generateInvoicePDF(res, order, user, items) {
    const doc = new PDFDocument({ margin: 50, size: 'A4' });

    // Pipe doc output directly to the Express response stream
    doc.pipe(res);

    // 1. Navy header block
    doc.rect(0, 0, doc.page.width, 120).fill('#0A1628');

    // 2. Gold strip divider
    doc.rect(0, 120, doc.page.width, 10).fill('#C9A84C');

    // 3. Header text content
    doc.fillColor('#C9A84C')
       .font('Helvetica-Bold')
       .fontSize(24)
       .text('LIBRARY SYSTEM 📚', 50, 45);

    doc.fillColor('#FFFFFF')
       .font('Helvetica')
       .fontSize(9)
       .text('123 Bibliophile Way, Alexandria', doc.page.width - 250, 45, { align: 'right', width: 200 })
       .text('support@library.com', doc.page.width - 250, 60, { align: 'right', width: 200 })
       .text('+1 (555) BOOK-LOVE', doc.page.width - 250, 75, { align: 'right', width: 200 });

    // 4. Document title
    doc.fillColor('#0A1628')
       .font('Helvetica-Bold')
       .fontSize(20)
       .text('INVOICE', 50, 155);

    // 5. Order/invoice details
    doc.fillColor('#4B5563')
       .font('Helvetica')
       .fontSize(9)
       .text(`Invoice Number: INV-${order.id}`, 50, 185)
       .text(`Order Date: ${new Date(order.created_at).toLocaleDateString()}`, 50, 200)
       .text(`Status: Completed`, 50, 215);

    // 6. Billing details (BILL TO)
    doc.fillColor('#0A1628')
       .font('Helvetica-Bold')
       .fontSize(11)
       .text('BILL TO:', doc.page.width - 230, 155);

    doc.fillColor('#4B5563')
       .font('Helvetica')
       .fontSize(9)
       .text(user.full_name, doc.page.width - 230, 175, { width: 180 })
       .text(user.email, doc.page.width - 230, 190, { width: 180 });

    // 7. Table Header setup
    let y = 260;
    doc.rect(50, y, doc.page.width - 100, 22).fill('#0A1628');
    
    doc.fillColor('#C9A84C')
       .font('Helvetica-Bold')
       .fontSize(9)
       .text('Book Title', 60, y + 7)
       .text('Author', 230, y + 7)
       .text('Qty', 360, y + 7, { width: 30, align: 'right' })
       .text('Unit Price', 400, y + 7, { width: 60, align: 'right' })
       .text('Subtotal', 480, y + 7, { width: 60, align: 'right' });

    y += 22;

    // 8. Iterate & render items
    items.forEach((item, index) => {
        // Striped background rows for elegant list look
        if (index % 2 === 0) {
            doc.rect(50, y, doc.page.width - 100, 20).fill('#F3F4F6');
        }
        
        doc.fillColor('#374151')
           .font('Helvetica')
           .fontSize(9);

        const subtotal = parseFloat(item.price_at_purchase) * item.quantity;
        doc.text(item.title, 60, y + 6, { width: 160, height: 10, ellipsis: true })
           .text(item.author || 'Unknown', 230, y + 6, { width: 120, height: 10, ellipsis: true })
           .text(item.quantity.toString(), 360, y + 6, { width: 30, align: 'right' })
           .text(`$${parseFloat(item.price_at_purchase).toFixed(2)}`, 400, y + 6, { width: 60, align: 'right' })
           .text(`$${subtotal.toFixed(2)}`, 480, y + 6, { width: 60, align: 'right' });

        y += 20;
    });

    // 9. Horizontal total line separator
    y += 10;
    doc.moveTo(50, y)
       .lineTo(doc.page.width - 50, y)
       .strokeColor('#C9A84C')
       .lineWidth(1.5)
       .stroke();

    // 10. Total Row
    y += 12;
    doc.fillColor('#0A1628')
       .font('Helvetica-Bold')
       .fontSize(13)
       .text('Total Amount Paid:', doc.page.width - 250, y, { width: 120, align: 'right' })
       .text(`$${parseFloat(order.total_price).toFixed(2)}`, doc.page.width - 130, y, { width: 80, align: 'right' });

    // 11. Invoice Footer
    y = doc.page.height - 70;
    doc.moveTo(50, y)
       .lineTo(doc.page.width - 50, y)
       .strokeColor('#E5E7EB')
       .lineWidth(0.5)
       .stroke();
    
    doc.fillColor('#9CA3AF')
       .font('Helvetica')
       .fontSize(9)
       .text('Thank you for your purchase! — Library System', 50, y + 12, { align: 'center', width: doc.page.width - 100 });

    // Finalize the PDF stream
    doc.end();
}

module.exports = { generateInvoicePDF };
