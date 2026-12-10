/**
 * One row in an avatar menu's personal / destinations / account section
 * (navigation-scaffolding #2). Shared by the Brainstorm-side menus.
 *
 * Renders as an anchor so the link is copyable and middle-clickable, and so a
 * target outside the React router (`/legacy/`) is reached by a full page load
 * without any special casing. A link with no target — "My Assistant's Profile",
 * for a caller with no assistant and no way to create one here — renders disabled
 * rather than vanishing, so a reader who can act on it still finds it (entries
 * marked with an audience are the exception, see avatarMenuLinks.js).
 *
 * The entry for the page in view (`current`) is plain text marked
 * aria-current="page", and `showIcon` false drops the glyph (ADR
 * tapestry-explorer-read/0001 Decision 5).
 */
export default function AvatarMenuLink({ link, onNavigate, showIcon = true, current = false }) {
  const icon = showIcon && <span className="bs-usermenu-link-icon">{link.icon}</span>;
  if (current) {
    return (
      <span className="bs-usermenu-link is-current" aria-current="page">
        {icon}
        {link.label}
      </span>
    );
  }
  if (!link.to) {
    return (
      <span
        className="bs-usermenu-link is-disabled"
        aria-disabled="true"
        title={link.disabledReason}
      >
        {icon}
        {link.label}
      </span>
    );
  }
  return (
    <a href={link.to} className="bs-usermenu-link" onClick={onNavigate}>
      {icon}
      {link.label}
    </a>
  );
}
