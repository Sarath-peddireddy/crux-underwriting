// A small helper over pdf-lib: write down the page, line by line, without tracking positions everywhere.
import { PDFDocument, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import type { BrokerStyle } from "./brokers.ts";

const MARGIN = 50;
const GREY = rgb(0.4, 0.4, 0.4);
const LIGHT = rgb(0.94, 0.94, 0.92);

export interface Column {
  title: string;
  width: number;
  right?: boolean; // numbers line up on the right
}

export class PageWriter {
  private doc: PDFDocument;
  private page: PDFPage;
  private font: PDFFont;
  private bold: PDFFont;
  private style: BrokerStyle;
  private y: number; // how far up the page the next line goes

  private constructor(doc: PDFDocument, page: PDFPage, font: PDFFont, bold: PDFFont, style: BrokerStyle) {
    this.doc = doc;
    this.page = page;
    this.font = font;
    this.bold = bold;
    this.style = style;
    this.y = page.getHeight() - MARGIN;
  }

  static async start(style: BrokerStyle, title: string, date: string, landscape = false): Promise<PageWriter> {
    const doc = await PDFDocument.create();
    doc.setTitle(title);
    // A fixed date, so making the same file twice gives the same bytes.
    doc.setCreationDate(new Date(date));
    doc.setModificationDate(new Date(date));
    const page = doc.addPage(landscape ? [792, 612] : [612, 792]);
    const writer = new PageWriter(doc, page, await doc.embedFont(style.font), await doc.embedFont(style.bold), style);
    page.drawText("SAMPLE DATA. Fictional business, made for a demonstration.", { x: MARGIN, y: 28, size: 8, font: writer.font, color: GREY });
    return writer;
  }

  get width(): number {
    return this.page.getWidth() - MARGIN * 2;
  }

  space(points: number): void {
    this.y -= points;
  }

  letterhead(title: string): void {
    this.page.drawText(this.style.name, { x: MARGIN, y: this.y, size: 11, font: this.bold, color: this.style.colour });
    this.y -= 26;
    this.page.drawText(title, { x: MARGIN, y: this.y, size: 17, font: this.bold });
    this.y -= 10;
    this.page.drawLine({ start: { x: MARGIN, y: this.y }, end: { x: MARGIN + this.width, y: this.y }, thickness: 1.5, color: this.style.colour });
    this.y -= 22;
  }

  heading(text: string): void {
    this.y -= 6;
    this.page.drawText(text, { x: MARGIN, y: this.y, size: 11, font: this.bold, color: this.style.colour });
    this.y -= 18;
  }

  paragraph(text: string, size = 10.5): void {
    for (const line of this.wrap(text, this.width, size)) {
      this.page.drawText(line, { x: MARGIN, y: this.y, size, font: this.font });
      this.y -= size * 1.45;
    }
    this.y -= 6;
  }

  /** "Label: value" lines. */
  lines(rows: [string, string][]): void {
    for (const [label, value] of rows) {
      this.page.drawText(`${label}:`, { x: MARGIN, y: this.y, size: 10, font: this.bold });
      this.wrappedValue(value, MARGIN + 190, this.width - 190);
    }
  }

  /** Two columns with a rule under each row. */
  table2(rows: [string, string][]): void {
    for (const [label, value] of rows) {
      this.page.drawText(label, { x: MARGIN + 6, y: this.y, size: 10, font: this.font, color: GREY });
      this.wrappedValue(value, MARGIN + 200, this.width - 206);
      this.page.drawLine({ start: { x: MARGIN, y: this.y + 9 }, end: { x: MARGIN + this.width, y: this.y + 9 }, thickness: 0.5, color: LIGHT });
      this.y -= 5;
    }
  }

  /** Shaded boxes, two across, with the label above the value. */
  boxes(rows: [string, string][]): void {
    const boxWidth = (this.width - 12) / 2;
    for (let i = 0; i < rows.length; i += 2) {
      rows.slice(i, i + 2).forEach(([label, value], side) => {
        const x = MARGIN + side * (boxWidth + 12);
        this.page.drawRectangle({ x, y: this.y - 34, width: boxWidth, height: 44, color: LIGHT });
        this.page.drawText(label, { x: x + 8, y: this.y - 3, size: 8, font: this.font, color: GREY });
        this.wrap(value, boxWidth - 16, 9).slice(0, 2).forEach((line, n) => {
          this.page.drawText(line, { x: x + 8, y: this.y - 16 - n * 11, size: 9, font: this.bold });
        });
      });
      this.y -= 52;
    }
  }

  grid(columns: Column[], rows: string[][], boldLast = false): void {
    const size = 8.5;
    const drawRow = (cells: string[], font: PDFFont, color = rgb(0, 0, 0)) => {
      let x = MARGIN;
      columns.forEach((c, i) => {
        const text = cells[i] ?? "";
        const offset = c.right ? c.width - 6 - font.widthOfTextAtSize(text, size) : 4;
        this.page.drawText(text, { x: x + offset, y: this.y, size, font, color });
        x += c.width;
      });
    };
    this.page.drawRectangle({ x: MARGIN, y: this.y - 6, width: this.width, height: 19, color: this.style.colour });
    drawRow(columns.map((c) => c.title), this.bold, rgb(1, 1, 1));
    this.y -= 21;
    rows.forEach((row, i) => {
      drawRow(row, boldLast && i === rows.length - 1 ? this.bold : this.font);
      this.page.drawLine({ start: { x: MARGIN, y: this.y - 6 }, end: { x: MARGIN + this.width, y: this.y - 6 }, thickness: 0.5, color: LIGHT });
      this.y -= 19;
    });
    this.y -= 6;
  }

  async finish(): Promise<Uint8Array> {
    if (this.y < 40) throw new Error("The page ran out of space. Add a page or shorten the text.");
    return this.doc.save();
  }

  private wrappedValue(value: string, x: number, width: number): void {
    for (const line of this.wrap(value, width, 10)) {
      this.page.drawText(line, { x, y: this.y, size: 10, font: this.font });
      this.y -= 15;
    }
  }

  private wrap(text: string, width: number, size: number): string[] {
    const lines: string[] = [];
    let line = "";
    for (const word of text.split(" ")) {
      const longer = line ? `${line} ${word}` : word;
      if (line && this.font.widthOfTextAtSize(longer, size) > width) {
        lines.push(line);
        line = word;
      } else {
        line = longer;
      }
    }
    return [...lines, line];
  }
}
