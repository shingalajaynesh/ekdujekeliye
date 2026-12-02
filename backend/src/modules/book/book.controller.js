import { bookService } from './book.service.js';
import { bookWhatsAppService } from './bookWhatsApp.service.js';
import { BookOrder } from '../../models/BookOrder.js';
import { recordAuditLog } from '../../services/auditLog.service.js';

export const bookController = {
  /**
   * Public: Get book catalog metadata & pricing
   */
  async getCatalog(req, res) {
    try {
      const data = bookService.getCatalog();
      return res.status(200).json(data);
    } catch (err) {
      console.error('[BookController getCatalog Error]:', err);
      return res.status(500).json({ success: false, error: err.message });
    }
  },

  /**
   * Public: Create draft book order and Razorpay order
   */
  async createOrder(req, res) {
    try {
      const result = await bookService.createOrder(req.body);
      return res.status(201).json(result);
    } catch (err) {
      console.error('[BookController createOrder Error]:', err);
      return res.status(400).json({ success: false, error: err.message });
    }
  },

  /**
   * Public: Initiate or resume Razorpay checkout for an existing draft order
   */
  async initiatePayment(req, res) {
    try {
      const { orderId } = req.body;
      const result = await bookService.initiatePayment(orderId);
      return res.status(200).json(result);
    } catch (err) {
      console.error('[BookController initiatePayment Error]:', err);
      return res.status(400).json({ success: false, error: err.message });
    }
  },

  /**
   * Public: Verify payment signature and capture order
   */
  async verifyPayment(req, res) {
    try {
      const result = await bookService.verifyPayment(req.body);
      return res.status(200).json(result);
    } catch (err) {
      console.error('[BookController verifyPayment Error]:', err);
      return res.status(400).json({ success: false, error: err.message });
    }
  },

  /**
   * Public: Live tracking lookup by orderId
   */
  async getOrderTracking(req, res) {
    try {
      const { orderId } = req.params;
      const result = await bookService.getOrderTracking(orderId);
      if (!result.success) {
        return res.status(404).json(result);
      }
      return res.status(200).json(result);
    } catch (err) {
      console.error('[BookController getOrderTracking Error]:', err);
      return res.status(500).json({ success: false, error: err.message });
    }
  },

  /**
   * Admin: List & search book orders
   */
  async getAdminOrders(req, res) {
    try {
      const { status, search, dateRange, startDate, endDate, sortBy, sortOrder, page, limit } = req.query;
      const role = String(req.user?.role || '').toLowerCase();
      const isSuperAdmin = role === 'super_admin' || role === 'superadmin';
      const result = await bookService.getAdminOrders({
        status,
        search,
        dateRange,
        startDate,
        endDate,
        sortBy,
        sortOrder,
        page,
        limit,
        isSuperAdmin
      });
      return res.status(200).json(result);
    } catch (err) {
      console.error('[BookController getAdminOrders Error]:', err);
      return res.status(500).json({ success: false, error: err.message });
    }
  },

  /**
   * Admin: Get single order by ID
   */
  async getAdminOrderById(req, res) {
    try {
      const { orderId } = req.params;
      const order = await BookOrder.findOne({ orderId: String(orderId || '').trim().toUpperCase() }).lean();
      if (!order) {
        return res.status(404).json({ success: false, error: 'Order not found' });
      }
      return res.status(200).json({ success: true, order });
    } catch (err) {
      console.error('[BookController getAdminOrderById Error]:', err);
      return res.status(500).json({ success: false, error: err.message });
    }
  },

  /**
   * Admin: Update fulfillment (mark shipped, assign courier, AWB, notes)
   */
  async fulfillOrder(req, res) {
    try {
      const { orderId } = req.params;
      const result = await bookService.fulfillOrder(orderId, req.body);
      void recordAuditLog({
        req,
        res,
        category: 'BOOK_ORDER',
        action: 'BOOK_ORDER_FULFILLED',
        entityType: 'BookOrder',
        entityId: orderId,
        summary: `Updated book order ${orderId} fulfillment (${req.body?.status || 'updated'})`,
        metadata: { orderId, status: req.body?.status, courierName: req.body?.courierName, awbNumber: req.body?.awbNumber }
      });
      return res.status(200).json(result);
    } catch (err) {
      console.error('[BookController fulfillOrder Error]:', err);
      return res.status(400).json({ success: false, error: err.message });
    }
  },

  /**
   * Super Admin (Krishna): Bulk Nandan Courier dispatch / fulfillment update
   */
  async bulkFulfillOrders(req, res) {
    try {
      const { items, courierName = 'Nandan Courier Limited', status = 'shipped', sendWhatsApp = true } = req.body || {};
      const result = await bookService.bulkFulfillOrders(items, {
        defaultCourierName: courierName,
        defaultStatus: status,
        sendWhatsApp
      });
      void recordAuditLog({
        req,
        res,
        category: 'BOOK_ORDER',
        action: 'BOOK_ORDERS_BULK_FULFILLED',
        entityType: 'BookOrder',
        entityId: `batch:${Array.isArray(items) ? items.length : 0}`,
        summary: `Bulk fulfilled ${Array.isArray(items) ? items.length : 0} book order(s) via ${courierName}`,
        metadata: { count: Array.isArray(items) ? items.length : 0, courierName, status, sendWhatsApp }
      });
      return res.status(200).json(result);
    } catch (err) {
      console.error('[BookController bulkFulfillOrders Error]:', err);
      return res.status(400).json({ success: false, error: err.message });
    }
  },

  /**
   * Super Admin (Krishna): Match parsed Nandan Courier Word (.docx) manifest rows to paid book orders
   */
  async matchCourierManifest(req, res) {
    try {
      const { entries } = req.body || {};
      const result = await bookService.matchCourierManifest(entries);
      return res.status(200).json({ success: true, ...result });
    } catch (err) {
      console.error('[BookController matchCourierManifest Error]:', err);
      return res.status(400).json({ success: false, error: err.message || 'Manifest matching failed.' });
    }
  },

  /**
   * Public: Submit book feedback / review
   */
  async submitFeedback(req, res) {
    try {
      const result = await bookService.submitFeedback(req.body);
      return res.status(201).json(result);
    } catch (err) {
      console.error('[BookController submitFeedback Error]:', err);
      return res.status(400).json({ success: false, error: err.message });
    }
  },

  /**
   * Public: Get public approved testimonials
   */
  async getPublicFeedbacks(req, res) {
    try {
      const { limit } = req.query;
      const result = await bookService.getPublicFeedbacks(limit);
      return res.status(200).json(result);
    } catch (err) {
      console.error('[BookController getPublicFeedbacks Error]:', err);
      return res.status(500).json({ success: false, error: err.message });
    }
  },

  /**
   * Admin: Trigger manual WhatsApp notification
   */
  async sendManualWhatsApp(req, res) {
    try {
      const { orderId } = req.params;
      const { type } = req.body;
      const result = await bookService.sendManualWhatsApp(orderId, type);
      if (!result.success) {
        return res.status(200).json({
          success: false,
          message: result.error || result.reason || 'WhatsApp મોકલવામાં સમસ્યા આવી.',
          code: result.code
        });
      }
      void recordAuditLog({
        req,
        res,
        category: 'WHATSAPP',
        action: 'BOOK_ORDER_WHATSAPP_SENT',
        entityType: 'BookOrder',
        entityId: orderId,
        summary: `Sent manual WhatsApp (${type}) for book order ${orderId}`,
        metadata: { orderId, type }
      });
      return res.status(200).json({
        success: true,
        message: 'WhatsApp મેસેજ સફળતાપૂર્વક રવાના થયો!',
        data: result
      });
    } catch (err) {
      console.error('[BookController sendManualWhatsApp Error]:', err);
      return res.status(400).json({
        success: false,
        message: err.message || 'WhatsApp મોકલવામાં સમસ્યા આવી.',
        error: err.message
      });
    }
  },

  /**
   * Admin: Get precomputed WhatsApp text and wa.me URL
   */
  async getWhatsAppPreview(req, res) {
    try {
      const { orderId } = req.params;
      const { type = 'ORDER_CONFIRMED' } = req.query;
      const order = await BookOrder.findOne({ orderId: String(orderId).trim().toUpperCase() });
      if (!order) {
        return res.status(404).json({ success: false, message: 'Order not found' });
      }
      const text = bookWhatsAppService.buildMessageText(type, order);
      const url = bookWhatsAppService.getWhatsAppWebUrl(type, order);
      return res.status(200).json({ success: true, type, text, url });
    } catch (err) {
      console.error('[BookController getWhatsAppPreview Error]:', err);
      return res.status(400).json({ success: false, message: err.message });
    }
  },

  /**
   * Admin: Update shipping slip print status for one or multiple orders
   */
  async updatePrintStatus(req, res) {
    try {
      const { orderIds, isPrinted } = req.body;
      const result = await bookService.updatePrintStatus(orderIds, isPrinted);
      return res.status(200).json(result);
    } catch (err) {
      console.error('[BookController updatePrintStatus Error]:', err);
      return res.status(400).json({ success: false, error: err.message });
    }
  },

  /**
   * Admin: Sync & match pending book orders against live Razorpay payments
   */
  async reconcileRazorpay(req, res) {
    try {
      const result = await bookService.reconcileAllWithRazorpay();
      return res.status(200).json(result);
    } catch (err) {
      console.error('[BookController reconcileRazorpay Error]:', err);
      return res.status(400).json({ success: false, error: err.message || 'Razorpay sync failed.' });
    }
  },

  /**
   * Admin: Check or match & approve a specific book order against Razorpay
   */
  async verifyOrderWithRazorpay(req, res) {
    try {
      const { orderId } = req.params;
      const { paymentIdOrUtr, sendWhatsApp = true } = req.body || {};
      const result = await bookService.verifyOrderManuallyWithRazorpay({
        orderId,
        paymentIdOrUtr,
        sendWhatsApp,
        adminUser: req.user
      });
      return res.status(200).json(result);
    } catch (err) {
      console.error('[BookController verifyOrderWithRazorpay Error]:', err);
      return res.status(400).json({ success: false, error: err.message || 'Razorpay verification failed.' });
    }
  },

  /**
   * Admin: Export orders to CSV
   */
  async exportOrders(req, res) {
    try {
      const { status, search, dateRange, startDate, endDate } = req.query;
      const csvData = await bookService.exportOrdersToCsv({ status, search, dateRange, startDate, endDate });
      const filename = `book_orders_${new Date().toISOString().slice(0, 10)}.csv`;
      const rowCount = Math.max(0, String(csvData || '').split('\n').length - 1);

      void recordAuditLog({
        req,
        res,
        category: 'EXPORT',
        action: 'EXPORT_BOOK_ORDERS_CSV',
        entityType: 'BookOrder',
        entityId: filename,
        summary: `Exported ${rowCount} book order(s) as CSV (${filename})`,
        metadata: { format: 'CSV', filename, exportedCount: rowCount, filters: { status, search, dateRange, startDate, endDate } }
      });

      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      return res.status(200).send(csvData);
    } catch (err) {
      console.error('[BookController exportOrders Error]:', err);
      return res.status(500).json({ success: false, error: err.message });
    }
  }
};

