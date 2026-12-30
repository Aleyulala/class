// Deneme için Kod.gs yerine: Sohbet.gs'nin kullandığı işlevlerin en küçük hâli (gerçek adres ve anahtar içermez)
var CR_BRIDGE_CONFIG = { GEMINI_API_KEY: 'SAHTE', CONTACT_ROUTING: { ali: { label: 'ALİ', subjectPrefix: '[ALİ]', recipientEmail: 'bir@ornek.test' }, negron: { label: 'NSONE', subjectPrefix: '[NSONE]', recipientEmail: 'iki@ornek.test' }, github: { label: 'Saved', subjectPrefix: '[Saved]', recipientEmail: 'iki@ornek.test' } } };
function getAiKeys_() { return ['SAHTE']; }
function getAiModels_() { return ['gemini-deneme']; }
function getAiQuotaStatus_() { return { allowed: true, remaining: 100 }; }
function checkAiMinuteRateLimit_() { return true; }
function incrementAiQuota_() {}
function buildClassroomFeedPayload_() { return { items: [] }; }
function jsonResponse_(o, geri) { return ContentService.createTextOutput(geri ? geri + '(' + JSON.stringify(o) + ')' : JSON.stringify(o)); }
function handleChatApi_() { return jsonResponse_({ ok: false, eski: true }); }
function handleContactSubmission_() { return { ok: false, eski: true }; }
function renderClassChatHtml_() { return HtmlService.createHtmlOutput('eski'); }
function apiChatSil() { return { ok: true, eski: true }; }
function doGet(e) { var p = (e && e.parameter) || {}; if (p.classic === '1') return HtmlService.createHtmlOutput('Nsone Bot'); if (p.action) return handleChatApi_(String(p.action), p, p.callback); return renderClassChatHtml_(p); }
