import React from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { ArrowLeft } from "lucide-react";

/**
 * History-aware back button. Goes to the previous page when there is one,
 * otherwise falls back to the dashboard.
 * @param {{ label?: string; className?: string }} props
 */
export default function BackButton({ label, className = "" }) {
  const navigate = useNavigate();
  const goBack = () => {
    if (window.history.state && window.history.state.idx > 0) {
      navigate(-1);
    } else {
      navigate("/");
    }
  };

  return (
    <Button
      variant="ghost"
      size={label ? "sm" : "icon"}
      onClick={goBack}
      aria-label="Go back"
      className={`gap-1.5 ${className}`}
    >
      <ArrowLeft className="h-4 w-4" />
      {label ? <span>{label}</span> : null}
    </Button>
  );
}