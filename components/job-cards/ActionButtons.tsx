"use client";

import { Download, Eye, Pencil, Trash2, UsersRound } from "lucide-react";
import styles from "./ActionButtons.module.css";

type ActionButtonsProps = {
  label: string;
  onView: () => void;
  onDownload?: () => void;
  onStatus?: () => void;
  statusLabel?: string;
  onEdit?: () => void;
  onDelete?: () => void;
};

export default function ActionButtons({ label, onView, onDownload, onStatus, statusLabel = "Change status", onEdit, onDelete }: ActionButtonsProps) {
  const actions = [
    { key: "view", text: "View", Icon: Eye, className: "view", onClick: onView },
    ...(onDownload ? [{ key: "download", text: "Download", Icon: Download, className: "download", onClick: onDownload }] : []),
    ...(onStatus ? [{ key: "status", text: statusLabel, Icon: UsersRound, className: "status", onClick: onStatus }] : []),
    ...(onEdit ? [{ key: "edit", text: "Edit", Icon: Pencil, className: "edit", onClick: onEdit }] : []),
    ...(onDelete ? [{ key: "delete", text: "Delete", Icon: Trash2, className: "delete", onClick: onDelete }] : []),
  ];

  return <div className={styles.actions}>
    {actions.map(({ key, text, Icon, className, onClick }) => <button
      key={key}
      type="button"
      className={`${styles.button} ${styles[className] ?? ""}`}
      aria-label={`${text} ${label}`}
      onClick={onClick}
    >
      <Icon size={17} strokeWidth={2.1} aria-hidden="true" />
      <span className={styles.tooltip} role="tooltip">{text} {label}</span>
    </button>)}
  </div>;
}
