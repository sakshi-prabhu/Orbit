// Mobile navigation: a bar fixed to the bottom of the screen (hidden on desktop via "md:hidden").
// Settings is left out here to keep the bar uncluttered; it'll be reachable from the Assistant/Settings later.
import NavLink from "./NavLink";
import { navItems } from "./nav-items";

export default function MobileNav() {
  return (
    <nav className="fixed inset-x-0 bottom-0 z-10 flex border-t border-zinc-200 bg-white md:hidden dark:border-zinc-800 dark:bg-zinc-950">
      {navItems.map((item) => (
        <NavLink key={item.href} href={item.href} compact />
      ))}
    </nav>
  );
}
