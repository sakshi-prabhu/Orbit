// Layout for pages in the (auth) folder, e.g. /login.
// No sidebar here: just the page centered on screen.
export default function AuthLayout({ children }) {
  return (
    <div className="flex flex-1 items-center justify-center bg-zinc-50 p-6 dark:bg-black">
      <div className="w-full max-w-sm">{children}</div>
    </div>
  );
}
