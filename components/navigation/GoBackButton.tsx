"use client";

import { useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";

type GoBackButtonProps = {
  fallbackHref: string;
  destinationLabel: string;
};

export default function GoBackButton({ fallbackHref, destinationLabel }: GoBackButtonProps) {
  const router = useRouter();

  function goBack() {
    const historyIndex = window.history.state?.idx;
    if (typeof historyIndex === "number" && historyIndex > 0) router.back();
    else router.push(fallbackHref);
  }

  return <button className="go-back-button" type="button" onClick={goBack} aria-label={`Go back to ${destinationLabel}`}>
    <ArrowLeft size={16} aria-hidden="true" />
    <span>Go Back</span>
    <span className="go-back-destination">{destinationLabel}</span>
  </button>;
}
