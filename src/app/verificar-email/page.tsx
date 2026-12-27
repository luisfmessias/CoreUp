import type { Metadata } from "next";
import { VerifyEmailView } from "@/components/AccountRecovery";

export const metadata: Metadata = {
  title: "Confirmar e-mail | CoreUp",
  robots: { index: false }
};

export default function Page() {
  return <VerifyEmailView />;
}
