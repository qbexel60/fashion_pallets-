/** The shop's WhatsApp number: country code 880, no '+'. */
const SHOP_WHATSAPP = '8801943415089';

const socialLinks = {
  facebook: 'https://www.facebook.com/Fashionpalettebd?mibextid=ZbWKwL',
  instagram: 'https://www.instagram.com/fashion_pallete_bd?igsh=Ym05M3MwcnJhaWdr',
  tiktok: 'https://www.tiktok.com/@sumaiyamaliha323?_t=ZS-8sjhK1PQHNI&_r=1',
  whatsApp: `https://wa.me/${SHOP_WHATSAPP}?text=Is%20someone%20available%20for%20chat%3F`,
};

/** A phone number in the form wa.me needs (digits with the country code), or '' if it isn't one. */
function toWhatsAppNumber(value: string | undefined): string {
  const digits = (value ?? '').replace(/\D/g, '').replace(/^00/, '');
  if (/^01\d{9}$/.test(digits)) return `88${digits}`; // 01XXXXXXXXX
  if (/^1\d{9}$/.test(digits)) return `880${digits}`; // 1XXXXXXXXX
  return /^\d{10,15}$/.test(digits) ? digits : '';
}

/**
 * Where shop orders go: NEXT_PUBLIC_WHATSAPP_NUMBER when it is set to a valid number, else the
 * shop's own number, so the order buttons work even if the variable is missing from a deployment.
 */
export const WHATSAPP_NUMBER = toWhatsAppNumber(process.env.NEXT_PUBLIC_WHATSAPP_NUMBER) || SHOP_WHATSAPP;

export default socialLinks;
