export function Footer() {
  return (
    <footer className="border-t py-6 md:py-8">
      <div className="container px-4">
        <div className="flex flex-col items-center justify-between gap-4 md:flex-row">
          <p className="text-sm text-muted-foreground">
            &copy; {new Date().getFullYear()} Predify. All rights reserved.
          </p>
          <p className="text-xs text-muted-foreground">
            Data from Polymarket and Kalshi
          </p>
        </div>
      </div>
    </footer>
  );
}
