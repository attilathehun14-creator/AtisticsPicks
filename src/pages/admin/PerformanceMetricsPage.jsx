import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { getStoredMetrics } from '@/lib/performanceMonitoring';
import { getStoredErrors } from '@/lib/errorTracking';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Activity, AlertTriangle, Clock, Zap, ArrowLeft } from 'lucide-react';
import { Button } from '@/components/ui/button';

export default function PerformanceMetricsPage() {
  const [metrics, setMetrics] = useState([]);
  const [errors, setErrors] = useState([]);

  const loadData = () => {
    setMetrics(getStoredMetrics());
    setErrors(getStoredErrors());
  };

  useEffect(() => {
    loadData();
    const interval = setInterval(loadData, 5000);
    return () => clearInterval(interval);
  }, []);

  const clearData = () => {
    localStorage.removeItem('perf_metrics');
    localStorage.removeItem('app_errors');
    loadData();
  };

  const getAverage = (name) => {
    const filtered = metrics.filter(m => m.name === name);
    if (!filtered.length) return 0;
    const sum = filtered.reduce((acc, curr) => acc + curr.value, 0);
    return (sum / filtered.length).toFixed(2);
  };

  return (
    <div className="admin-shell min-h-screen text-white">
    <div className="admin-container max-w-6xl space-y-6">
      <div className="admin-page-header">
        <div className="flex items-center gap-3">
          <Link to="/admin" className="admin-back-button" aria-label="Admin paneline dön">
            <ArrowLeft className="h-5 w-5" />
          </Link>
          <div>
            <h1 className="admin-page-title">Performans İzleme</h1>
            <p className="admin-page-subtitle">Web Vitals ve istemci taraflı hata kayıtlarını yerel depolamadan izleyin.</p>
          </div>
        </div>
        <Button onClick={clearData} variant="destructive" size="sm">Verileri Temizle</Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="admin-card">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-slate-300">Ortalama LCP</CardTitle>
            <Activity className="h-4 w-4 text-blue-400" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-white">{getAverage('LCP')} ms</div>
            <p className="text-xs text-slate-500">Largest Contentful Paint</p>
          </CardContent>
        </Card>
        <Card className="admin-card">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-slate-300">Ortalama FID</CardTitle>
            <Zap className="h-4 w-4 text-amber-400" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-white">{getAverage('FID')} ms</div>
            <p className="text-xs text-slate-500">First Input Delay</p>
          </CardContent>
        </Card>
        <Card className="admin-card">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-slate-300">Ortalama CLS</CardTitle>
            <AlertTriangle className="h-4 w-4 text-green-400" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-white">{getAverage('CLS')}</div>
            <p className="text-xs text-slate-500">Cumulative Layout Shift</p>
          </CardContent>
        </Card>
        <Card className="admin-card">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-slate-300">Yüklenme Süresi</CardTitle>
            <Clock className="h-4 w-4 text-purple-400" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-white">{getAverage('LoadTime')} ms</div>
            <p className="text-xs text-slate-500">Sayfa Yüklenme (Load Event)</p>
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="metrics" className="w-full">
        <TabsList className="rounded-2xl bg-slate-900 border border-slate-800 p-1">
          <TabsTrigger value="metrics">Metrik Geçmişi</TabsTrigger>
          <TabsTrigger value="errors">Hata Kayıtları ({errors.length})</TabsTrigger>
        </TabsList>
        <TabsContent value="metrics" className="mt-4">
          <Card className="admin-card">
            <CardHeader>
              <CardTitle>Web Vitals Metrikleri</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                {metrics.slice().reverse().map((m, i) => (
                  <div key={i} className="flex flex-col gap-2 justify-between p-4 bg-slate-950/45 rounded-2xl border border-slate-800 sm:flex-row sm:items-center">
                    <div>
                      <span className="font-bold text-blue-400">{m.name}</span>
                      <span className="text-slate-400 text-sm ml-2">{new Date(m.timestamp).toLocaleTimeString()}</span>
                    </div>
                    <div className="font-mono text-slate-200">{Number(m.value).toFixed(2)} {m.name !== 'CLS' ? 'ms' : ''}</div>
                  </div>
                ))}
                {metrics.length === 0 && <div className="admin-empty-state">Henüz metrik kaydedilmedi.</div>}
              </div>
            </CardContent>
          </Card>
        </TabsContent>
        <TabsContent value="errors" className="mt-4">
          <Card className="admin-card">
            <CardHeader>
              <CardTitle>İstemci Taraflı Hatalar</CardTitle>
              <CardDescription>Uygulama genelinde yakalanan hatalar</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                {errors.slice().reverse().map((e, i) => (
                  <div key={i} className="flex flex-col p-4 bg-red-950/20 rounded-2xl border border-red-900/50">
                    <div className="flex justify-between items-center mb-2">
                      <span className="font-bold text-red-400">{e.type}</span>
                      <span className="text-slate-400 text-sm">{new Date(e.timestamp).toLocaleString()}</span>
                    </div>
                    <div className="text-slate-300 text-sm font-mono break-all">{JSON.stringify(e.details, null, 2)}</div>
                    <div className="text-slate-500 text-xs mt-2 truncate">{e.url}</div>
                  </div>
                ))}
                {errors.length === 0 && <div className="admin-empty-state">Henüz hata kaydedilmedi.</div>}
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
    </div>
  );
}
