export function Footer() {
  return (
    <footer className="border-t bg-foreground text-background py-8 lg:py-12">
      <div className="mx-auto max-w-[1280px] px-4 md:px-8">
        <div className="flex flex-col items-center justify-between gap-4 md:flex-row">
          <div>
            <p className="text-xl lg:text-2xl font-bold mb-2">Predify</p>
            <p className="text-sm text-muted-foreground">
              Prediction market aggregator
            </p>
          </div>
          <div className="text-center md:text-right">
            <p className="text-sm text-muted-foreground">
              &copy; {new Date().getFullYear()} Predify. All rights reserved.
            </p>
            <p className="text-xs text-muted-foreground mt-1">
              Data from Polymarket and Kalshi
            </p>
          </div>
        </div>
      </div>
    </footer>
  );
}
