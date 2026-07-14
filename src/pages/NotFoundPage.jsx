import React from 'react';
import { Link } from 'react-router-dom';
import { Home, SearchX } from 'lucide-react';
import { Button } from '@/components/ui/button';

export default function NotFoundPage() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-slate-950 text-white p-6 text-center">
      <SearchX className="h-20 w-20 text-red-500 mb-6" />
      <h1 className="text-6xl font-bold text-red-500 mb-2">404</h1>
      <h2 className="text-2xl font-semibold mb-4">Sayfa Bulunamadı</h2>
      <p className="text-slate-400 mb-8 max-w-md">
        Aradığın sayfa mevcut değil veya taşınmış olabilir.
      </p>
      <Button asChild className="bg-red-600 hover:bg-red-700 text-white">
        <Link to="/">
          <Home className="mr-2 h-4 w-4" />
          Anasayfaya Dön
        </Link>
      </Button>
    </div>
  );
}
