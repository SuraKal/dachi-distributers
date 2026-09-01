import React from "react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { MoreVertical } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Compact action menu for table rows. Renders as a small icon button that
 * opens a dropdown with the given actions.
 * @param {{ items: Array<{ label?: string; icon?: React.ReactNode; onClick?: () => void; disabled?: boolean; destructive?: boolean; divider?: boolean }>; align?: "start" | "center" | "end" }} props
 */
export default function RowActions({ items = [], align = "end" }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="h-8 w-8 data-[state=open]:bg-accent"
          aria-label="Row actions"
        >
          <MoreVertical className="h-4 w-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align={align} className="min-w-[9rem]">
        {items.map((item, idx) =>
          item.divider ? (
            <DropdownMenuSeparator key={idx} />
          ) : (
            <DropdownMenuItem
              key={idx}
              disabled={item.disabled}
              onClick={item.onClick}
              className={cn(item.destructive && "text-destructive")}
            >
              {item.icon ? (
                <span className="mr-2 flex h-4 w-4 shrink-0 items-center justify-center">
                  {item.icon}
                </span>
              ) : null}
              {item.label}
            </DropdownMenuItem>
          ),
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}