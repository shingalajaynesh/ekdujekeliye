import { listInvoices, getInvoiceById, createInvoice, updateInvoiceStatus } from './invoice.service.js';
import { renderInvoicePdfBuffer } from './invoicePdf.service.js';

export async function list(req, res) {
  try {
    const items = await listInvoices(req.query);
    return res.json({ success: true, data: items });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message, code: 'INVOICE_LIST_ERROR' });
  }
}

export async function getOne(req, res) {
  try {
    const item = await getInvoiceById(req.params.id);
    if (!item) return res.status(404).json({ success: false, error: 'Invoice not found.', code: 'NOT_FOUND' });
    return res.json({ success: true, data: item });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message, code: 'INVOICE_FETCH_ERROR' });
  }
}

export async function create(req, res) {
  try {
    const created = await createInvoice(req.body || {}, req.mvUser);
    return res.status(201).json({ success: true, data: created });
  } catch (err) {
    const status = err?.code === 11000 ? 409 : 400;
    return res.status(status).json({
      success: false,
      error: err?.code === 11000 ? 'Invoice number already exists.' : err.message,
      code: 'INVOICE_CREATE_ERROR'
    });
  }
}

export async function patchStatus(req, res) {
  try {
    const updated = await updateInvoiceStatus(req.params.id, req.body?.status, req.mvUser);
    return res.json({ success: true, data: updated });
  } catch (err) {
    return res.status(400).json({ success: false, error: err.message, code: 'INVOICE_STATUS_ERROR' });
  }
}

export async function downloadPdf(req, res) {
  try {
    const invoice = await getInvoiceById(req.params.id);
    if (!invoice) return res.status(404).json({ success: false, error: 'Invoice not found.', code: 'NOT_FOUND' });

    const buffer = await renderInvoicePdfBuffer(invoice);
    const safeFilename = `${invoice.invoiceNumber.replace(/[^a-zA-Z0-9_-]/g, '_')}.pdf`;
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${safeFilename}"`);
    res.setHeader('Cache-Control', 'no-store');
    return res.send(buffer);
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message, code: 'INVOICE_PDF_ERROR' });
  }
}
