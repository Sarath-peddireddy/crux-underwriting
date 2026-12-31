// Each broker has their own look and habits, so the reader cannot rely on one layout.
import { rgb, StandardFonts, type RGB } from "pdf-lib";
import type { BrokerId } from "../cases/types.ts";

export interface BrokerStyle {
  name: string;
  contact: string;
  email: string;
  font: StandardFonts;
  bold: StandardFonts;
  colour: RGB;
  form: "table" | "lines" | "boxes";
  schedule: "pdf" | "xlsx";
  formMoney: (n: number) => string;
}

const full = (n: number) => n.toLocaleString("en-US");
const millions = (n: number) => String(n / 1_000_000);

export const BROKERS: Record<BrokerId, BrokerStyle> = {
  westmere: {
    name: "Westmere Insurance", contact: "Joan Aldous", email: "joan.aldous@westmere-insurance.example",
    font: StandardFonts.Helvetica, bold: StandardFonts.HelveticaBold, colour: rgb(0.12, 0.25, 0.45),
    form: "table", schedule: "pdf", formMoney: (n) => `$${full(n)}`,
  },
  halden: {
    name: "Halden Brokerage", contact: "Peter Quill", email: "p.quill@haldenbrokerage.example",
    font: StandardFonts.TimesRoman, bold: StandardFonts.TimesRomanBold, colour: rgb(0.45, 0.12, 0.18),
    form: "lines", schedule: "xlsx", formMoney: (n) => full(n),
  },
  carrow: {
    name: "Carrow Partners", contact: "Imogen Vale", email: "imogen@carrowpartners.example",
    font: StandardFonts.Helvetica, bold: StandardFonts.HelveticaBold, colour: rgb(0.05, 0.42, 0.42),
    form: "boxes", schedule: "pdf", formMoney: (n) => `$${millions(n)}m`,
  },
  orchard: {
    name: "Orchard Risk", contact: "Tess Marlow", email: "tess.marlow@orchardrisk.example",
    font: StandardFonts.Helvetica, bold: StandardFonts.HelveticaBold, colour: rgb(0.25, 0.38, 0.14),
    form: "table", schedule: "xlsx", formMoney: (n) => `USD ${millions(n)} million`,
  },
  pike: {
    name: "Pike and Lowe", contact: "Desmond Lowe", email: "dlowe@pikeandlowe.example",
    font: StandardFonts.Courier, bold: StandardFonts.CourierBold, colour: rgb(0.2, 0.2, 0.2),
    form: "lines", schedule: "pdf", formMoney: (n) => `$${full(n)}`,
  },
};
