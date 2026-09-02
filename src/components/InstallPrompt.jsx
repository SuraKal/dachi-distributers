import { useState, useEffect } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogClose,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Smartphone } from "lucide-react";

const DISMISS_KEY = "pwa_install_dismissed";

export default function InstallPrompt() {
  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [open, setOpen] = useState(false);
  const [hasNativeSupport, setHasNativeSupport] = useState(false);

  useEffect(() => {
    if (localStorage.getItem(DISMISS_KEY) === "1") return;

    if (window.matchMedia("(display-mode: standalone)").matches) return;
    if (window.navigator.standalone) return;

    const handler = (e) => {
      e.preventDefault();
      setDeferredPrompt(e);
      setHasNativeSupport(true);
      setOpen(true);
    };
    window.addEventListener("beforeinstallprompt", handler);

    const timer = setTimeout(() => {
      if (!open && localStorage.getItem(DISMISS_KEY) !== "1") {
        setOpen(true);
      }
    }, 1500);

    return () => {
      window.removeEventListener("beforeinstallprompt", handler);
      clearTimeout(timer);
    };
  }, []);

  const install = async () => {
    if (deferredPrompt) {
      await deferredPrompt.prompt();
      const result = await deferredPrompt.userChoice;
      if (result.outcome === "accepted") setOpen(false);
      setDeferredPrompt(null);
      return;
    }

    if (navigator.share) {
      try {
        await navigator.share({ title: "Michot Distributor", url: location.href });
      } catch {}
      return;
    }

    alert(
      "To install:\n\n• Chrome: click the install icon in the address bar, or use menu → Install app\n" +
        "• Safari (iOS): tap Share → Add to Home Screen\n" +
        "• Edge: click the install icon in the address bar",
    );
  };

  const dismissForever = () => {
    localStorage.setItem(DISMISS_KEY, "1");
    setOpen(false);
  };

  return (
    <Dialog open={open} onOpenChange={(v) => !v && dismissForever()}>
      <DialogContent className="max-w-sm text-center">
        <DialogHeader>
          <DialogTitle className="flex items-center justify-center gap-2">
            <Smartphone className="h-5 w-5" />
            Install Michot Distributor
          </DialogTitle>
        </DialogHeader>
        <p className="text-sm text-muted-foreground px-2">
          Add this app to your home screen for faster access, offline support,
          and a full-screen experience.
        </p>
        <DialogFooter className="flex flex-col gap-2 sm:flex-col">
          <Button onClick={install} className="w-full">
            {hasNativeSupport ? "Install now" : "How to install"}
          </Button>
          <DialogClose asChild>
            <Button
              variant="ghost"
              size="sm"
              className="text-muted-foreground"
              onClick={dismissForever}
            >
              Don't show this again
            </Button>
          </DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}