import { Settings } from "lucide-react";

interface HeaderMenuProps {
  onOpenSettings: () => void;
}

export function HeaderMenu({ onOpenSettings }: HeaderMenuProps) {
  return (
    <button
      className="flex-none ml-auto flex items-center justify-center w-[36px] min-w-[36px] h-[36px] rounded-lg
                 glass-subtle text-body cursor-pointer
                 transition-all duration-200 hover:bg-accent/10 hover:text-bright"
      onClick={onOpenSettings}
      aria-label="Settings"
    >
      <Settings size={16} className="shrink-0" />
    </button>
  );
}
