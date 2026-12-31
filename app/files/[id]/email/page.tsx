"use client";
import { EmailView } from "../../../../components/email.tsx";
import { FileFrame } from "../frame.tsx";

export default function EmailPage() {
  return <FileFrame>{(data, { id }) => <EmailView data={data.email} id={id} />}</FileFrame>;
}
