'use client';

import Link from 'next/link';
import { Menu } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Sheet,
  SheetContent,
  SheetTrigger,
  SheetTitle,
} from '@/components/ui/sheet';
import { ThemeToggle } from '@/components/ui/ThemeToggle';

export function Header() {
  return (
    <header className="sticky top-0 z-50 w-full border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
      <div className="mx-auto max-w-[1440px] flex h-14 lg:h-16 items-center px-4 md:px-8">
        <Link href="/home" className="self-stretch flex items-center space-x-2">
          <span className="text-xl lg:text-2xl font-bold text-primary">Predify</span>
        </Link>

        {/* Desktop Navigation */}
        <nav className="ml-auto hidden md:flex items-center space-x-4">
          <Link
            href="/home"
            className="self-stretch flex items-center text-sm lg:text-base font-medium text-muted-foreground hover:text-foreground transition-colors px-1"
          >
            Markets
          </Link>
          <ThemeToggle />
        </nav>

        {/* Mobile Navigation */}
        <div className="ml-auto flex items-center gap-2 md:hidden">
          <ThemeToggle />
          <Sheet>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon">
                <Menu className="h-5 w-5" />
                <span className="sr-only">Toggle menu</span>
              </Button>
            </SheetTrigger>
            <SheetContent side="right">
              <SheetTitle>Navigation</SheetTitle>
              <nav className="flex flex-col space-y-4 mt-6">
                <Link
                  href="/home"
                  className="text-lg font-medium hover:text-primary transition-colors"
                >
                  Markets
                </Link>
              </nav>
            </SheetContent>
          </Sheet>
        </div>
      </div>
    </header>
  );
}
