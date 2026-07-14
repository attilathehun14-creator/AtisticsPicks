import React from 'react';
import { Button } from '@/components/ui/button';
import { AlertTriangle, RefreshCw } from 'lucide-react';

class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error, errorInfo) {
    // Log error safely without crashing
    try {
      console.error("ErrorBoundary caught an error:", error, errorInfo);
    } catch (e) {
      console.error("Error logging failed", e);
    }
  }

  handleRetry = () => {
    this.setState({ hasError: false });
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="p-4 m-4 bg-slate-900 border border-slate-800 rounded-xl text-center shadow-xl">
          <div className="flex justify-center mb-4">
            <div className="h-12 w-12 rounded-full bg-slate-800 flex items-center justify-center">
              <AlertTriangle className="h-6 w-6 text-slate-400" />
            </div>
          </div>
          <h3 className="text-lg font-bold mb-2 text-white">Bölüm Yüklenemedi</h3>
          <p className="text-slate-400 text-sm mb-4">
            Bu kısmın yüklenmesi sırasında bir sorun oluştu. Bağlantınızı kontrol edip tekrar deneyin.
          </p>
          <Button onClick={this.handleRetry} variant="outline" size="sm" className="bg-slate-800 hover:bg-slate-700 text-white border-0">
            <RefreshCw className="w-4 h-4 mr-2" /> Yenile
          </Button>
        </div>
      );
    }

    return this.props.children;
  }
}

export default ErrorBoundary;