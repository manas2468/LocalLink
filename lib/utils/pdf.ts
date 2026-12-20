// ============================================================
// Snap Shopp — Table Tent PDF Generator (lib/utils/pdf.ts)
// Produces printable A5 PDF with store branding and scannable QR.
// ============================================================

import { PDFDocument, rgb, StandardFonts } from 'pdf-lib';

export async function generateTableTentPdf(params: {
  storeName: string;
  qrDataUrl: string;
  subdomainUrl: string;
}): Promise<Uint8Array> {
  const { storeName, qrDataUrl, subdomainUrl } = params;

  // A5 size in points: 420 x 595
  const pdfDoc = await PDFDocument.create();
  const page = pdfDoc.addPage([420, 595]);
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);

  // Background card outline
  page.drawRectangle({
    x: 20,
    y: 20,
    width: 380,
    height: 555,
    borderWidth: 2,
    borderColor: rgb(0.06, 0.06, 0.06), // #0F0F0F
    color: rgb(0.96, 0.95, 0.93), // Cream #F5F3EE
  });

  // Top header text
  page.drawText(storeName, {
    x: 40,
    y: 510,
    size: 20,
    font: fontBold,
    color: rgb(0.06, 0.09, 0.16), // slate-900
  });

  page.drawText('Scan with your camera to open our direct web app', {
    x: 40,
    y: 485,
    size: 11,
    font: fontRegular,
    color: rgb(0.39, 0.45, 0.55), // slate-500
  });

  // Embed QR Image
  if (qrDataUrl) {
    const pngImageBytes = await fetch(qrDataUrl).then((res) => res.arrayBuffer());
    const pngImage = await pdfDoc.embedPng(pngImageBytes);
    page.drawImage(pngImage, {
      x: 100,
      y: 200,
      width: 220,
      height: 220,
    });
  }

  // Bottom Instructions & Subdomain Link
  page.drawText('POWERED BY SNAP SHOPP • NO APP STORE NEEDED', {
    x: 78,
    y: 160,
    size: 10,
    font: fontBold,
    color: rgb(0.06, 0.06, 0.06), // #0F0F0F ink
  });

  page.drawText(subdomainUrl, {
    x: 130,
    y: 135,
    size: 11,
    font: fontBold,
    color: rgb(0.06, 0.09, 0.16),
  });

  return pdfDoc.save();
}
