import React from 'react';
import type { BookOrder } from '../../../types/book';
import { WhatsappIcon, XIcon, InfoIcon, CheckCircleIcon, CopyIcon } from '../../../components/Icons';
import { BookWhatsAppMessageType, buildBookWhatsAppText, buildBookWhatsAppUrl } from './bookOrderShared';

export interface BookOrderWhatsAppModalProps {
  whatsappModalOrder: BookOrder | null;
  setWhatsappModalOrder: React.Dispatch<React.SetStateAction<BookOrder | null>>;
  sendingWaKey: string | null;
  copyToClipboard: (text: string, id: string, customToast?: string | undefined) => Promise<void>;
  copiedId: string | null;
  handleSendWhatsApp: (orderId: string, type: BookWhatsAppMessageType) => Promise<void>;
}

export function BookOrderWhatsAppModal({ whatsappModalOrder, setWhatsappModalOrder, sendingWaKey, copyToClipboard, copiedId, handleSendWhatsApp }: BookOrderWhatsAppModalProps) {
  return (
    <>
      {/* WhatsApp Message Center Modal */}
      {whatsappModalOrder && (
        <div className="fixed inset-0 z-[160] flex items-center justify-center bg-black/60 backdrop-blur-xs p-3 sm:p-4 animate-in fade-in" onClick={() => setWhatsappModalOrder(null)}>
          <div className="bg-white rounded-3xl max-w-lg w-full shadow-2xl border border-stone-200 overflow-hidden animate-in zoom-in-95 duration-200 max-h-[92dvh] flex flex-col" onClick={(e) => e.stopPropagation()}>
            <div className="p-4 sm:p-5 border-b border-stone-200 flex items-center justify-between bg-stone-50 shrink-0">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-emerald-100 text-emerald-800 flex items-center justify-center shadow-2xs">
                  <WhatsappIcon className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-extrabold text-stone-900 text-sm sm:text-base flex items-center gap-2">
                    <span>WhatsApp મેસેજ સેન્ટર</span>
                    <span className="font-mono text-xs px-2 py-0.5 bg-stone-200 text-stone-800 rounded-md">
                      #{whatsappModalOrder.orderId}
                    </span>
                  </h3>
                  <p className="text-xs text-stone-500 font-medium mt-0.5">
                    ગ્રાહક: <strong className="text-stone-800">{whatsappModalOrder.customerName}</strong> &bull; +91 {whatsappModalOrder.phone}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setWhatsappModalOrder(null)}
                className="w-8 h-8 rounded-full bg-white border border-stone-200 flex items-center justify-center text-stone-500 hover:text-stone-900 cursor-pointer"
              >
                <XIcon className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 sm:p-5 space-y-3.5 overflow-y-auto">
              <div className="p-3 bg-amber-50 border border-amber-200/80 rounded-2xl text-[11px] text-amber-900 leading-relaxed flex items-start gap-2">
                <InfoIcon className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                <div>
                  <strong>ઝડપી રીત:</strong> "wa.me ખોલો" બટન પર ક્લિક કરવાથી WhatsApp સીધું ઓપન થશે અને ગ્રાહકને મોકલવા માટેનો સંપૂર્ણ ગુજરાતી મેસેજ આપોઆપ તૈયાર રહેશે.
                </div>
              </div>

              {([
                {
                  type: 'PAYMENT_PENDING' as BookWhatsAppMessageType,
                  title: 'પેમેન્ટ રીમાઇન્ડર (Payment Pending)',
                  desc: 'અધૂરા ઓર્ડર માટે ચૂકવણી પૂર્ણ કરવા અને ઘરબેઠા પુસ્તક મેળવવાની પેમેન્ટ લિંક.',
                  isSent: Boolean(whatsappModalOrder.whatsapp?.paymentReminderSent),
                  sentAt: whatsappModalOrder.whatsapp?.paymentReminderSentAt
                },
                {
                  type: 'ORDER_CONFIRMED' as BookWhatsAppMessageType,
                  title: 'ઓર્ડર કન્ફર્મ થયેલ (Order Confirmed)',
                  desc: 'ઓર્ડર સ્વીકારાઈ ગયો છે તેની વિગતો અને લાઈવ ઓર્ડર ટ્રેકિંગ લિંક.',
                  isSent: Boolean(whatsappModalOrder.whatsapp?.orderConfirmationSent),
                  sentAt: whatsappModalOrder.whatsapp?.orderConfirmationSentAt
                },
                {
                  type: 'ORDER_DISPATCHED' as BookWhatsAppMessageType,
                  title: 'કુરિયર રવાના ટ્રેકિંગ (Order Dispatched)',
                  desc: `કુરિયર પાર્ટનર (${whatsappModalOrder.fulfillment?.courierName || 'Nandan Courier Limited'}), AWB નં. અને શિપમેન્ટ ટ્રેકિંગ લિંક.`,
                  isSent: Boolean(whatsappModalOrder.whatsapp?.shippingUpdateSent),
                  sentAt: whatsappModalOrder.whatsapp?.shippingUpdateSentAt
                },
                {
                  type: 'ORDER_DELIVERED' as BookWhatsAppMessageType,
                  title: 'પુસ્તક પ્રતિભાવ & રિવ્યુ (Reader Feedback)',
                  desc: 'પુસ્તક ડિલિવર થયા પછી વાચકનો કિંમતી પ્રતિભાવ મેળવવા માટેનું ઓનલાઇન ફોર્મ.',
                  isSent: Boolean(whatsappModalOrder.whatsapp?.deliveryFeedbackSent),
                  sentAt: whatsappModalOrder.whatsapp?.deliveryFeedbackSentAt
                }
              ]).map((item) => {
                const messageText = buildBookWhatsAppText(item.type, whatsappModalOrder);
                const waUrl = buildBookWhatsAppUrl(item.type, whatsappModalOrder);
                const isSendingThis = sendingWaKey === `${whatsappModalOrder.orderId}_${item.type}`;

                return (
                  <div
                    key={item.type}
                    className="p-3.5 bg-stone-50 border border-stone-200 rounded-2xl space-y-2.5 transition-all hover:border-emerald-300"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="font-extrabold text-stone-900 text-xs flex items-center gap-2">
                        <span>{item.title}</span>
                        {item.isSent ? (
                          <span className="text-[10px] font-bold text-emerald-800 bg-emerald-100 px-2 py-0.5 rounded-full inline-flex items-center gap-1">
                            <CheckCircleIcon className="w-3 h-3" />
                            <span>મોકલાયેલ {item.sentAt ? `(${new Date(item.sentAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })})` : ''}</span>
                          </span>
                        ) : (
                          <span className="text-[10px] font-bold text-stone-500 bg-stone-200/80 px-2 py-0.5 rounded-full">
                            બાકી
                          </span>
                        )}
                      </div>
                    </div>

                    <p className="text-[11px] text-stone-600 leading-relaxed">
                      {item.desc}
                    </p>

                    <div className="flex items-center gap-2 pt-1 flex-wrap">
                      <a
                        href={waUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl shadow-2xs inline-flex items-center gap-1.5 transition-all cursor-pointer"
                        title="Open WhatsApp Web or Mobile App with prefilled message"
                      >
                        <WhatsappIcon className="w-3.5 h-3.5" />
                        <span>wa.me સીધો મેસેજ</span>
                      </a>

                      <button
                        type="button"
                        onClick={() => copyToClipboard(messageText, `msg_${item.type}`)}
                        className="px-2.5 py-1.5 bg-white border border-stone-200 hover:bg-stone-100 text-stone-700 font-bold text-xs rounded-xl inline-flex items-center gap-1 cursor-pointer transition-colors"
                        title="Copy text only"
                      >
                        <CopyIcon className="w-3 h-3 text-stone-500" />
                        <span>{copiedId === `msg_${item.type}` ? 'કોપી થયું!' : 'મેસેજ કોપી'}</span>
                      </button>

                      <button
                        type="button"
                        disabled={isSendingThis}
                        onClick={() => handleSendWhatsApp(whatsappModalOrder.orderId, item.type)}
                        className="px-2.5 py-1.5 bg-stone-200 hover:bg-stone-300 text-stone-800 font-bold text-xs rounded-xl inline-flex items-center gap-1 cursor-pointer transition-colors disabled:opacity-50"
                        title="Meta Cloud API દ્વારા મેસેજ મોકલો"
                      >
                        <span>{isSendingThis ? 'મોકલાઈ રહ્યું છે...' : 'Cloud API મોકલો'}</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="p-3 sm:p-4 border-t border-stone-200 bg-stone-50 flex items-center justify-end shrink-0">
              <button
                type="button"
                onClick={() => setWhatsappModalOrder(null)}
                className="px-4 py-2 bg-stone-200 hover:bg-stone-300 text-stone-800 font-bold text-xs rounded-xl cursor-pointer"
              >
                બંધ કરો
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
