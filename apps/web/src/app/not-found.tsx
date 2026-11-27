export default function NotFound() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-6 text-center">
      <h2 className="text-3xl font-bold tracking-tight mb-2">404 - Page Not Found</h2>
      <p className="text-muted-foreground mb-6">The outreach dashboard resource you requested does not exist.</p>
      <a href="/" className="px-4 py-2 rounded-md bg-primary text-primary-foreground font-medium text-sm">
        Return Home
      </a>
    </div>
  );
}
