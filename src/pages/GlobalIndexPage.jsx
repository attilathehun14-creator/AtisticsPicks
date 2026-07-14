import React, { useState, useEffect } from 'react';
import { supabase } from '@/lib/supabaseClient';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { AlertCircle, CheckCircle, HelpCircle, Loader2, Crown, BarChart, Target } from 'lucide-react';
import { motion } from 'framer-motion';

// Removed getStatusStyle since status column is gone
const getCardStyle = () => {
    return {
        icon: <Target className="h-5 w-5 text-blue-400" />,
        textColor: 'text-blue-400',
        borderColor: 'border-blue-500/30',
        bgColor: 'bg-slate-900/40'
    };
};

const GlobalIndexPage = () => {
    const [globalIndexData, setGlobalIndexData] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);

    useEffect(() => {
        const fetchGlobalIndexData = async () => {
            setLoading(true);
            try {
                // Updated table name
                const { data, error } = await supabase
                    .from('imza_maci_tavsiyesi')
                    .select('id, display_date, match_info, status, created_at')
                    .order('display_date', { ascending: false })
                    .order('id', { ascending: false });

                if (error) {
                    throw error;
                }
                setGlobalIndexData(data);
            } catch (err) {
                setError('Veriler yüklenirken bir hata oluştu: ' + err.message);
            } finally {
                setLoading(false);
            }
        };

        fetchGlobalIndexData();
    }, []);

    return (
        <div className="container mx-auto px-4 py-8">
            <motion.div
                initial={{ opacity: 0, y: -20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5 }}
                className="text-center mb-8"
            >
                <h1 className="text-4xl font-bold text-white tracking-tight flex items-center justify-center">
                    <Crown className="mr-3 h-10 w-10 text-yellow-400" /> İmza Maçı Tavsiyesi
                </h1>
                <p className="mt-4 text-lg text-slate-300 max-w-3xl mx-auto">
                    Bu bölümde merak ettiğiniz maçların global bahis firmalarındaki tahmin beklentilerini bulabilirsiniz.
                </p>
            </motion.div>

            {loading && (
                <div className="flex justify-center items-center h-64">
                    <Loader2 className="h-12 w-12 text-blue-400 animate-spin" />
                </div>
            )}

            {error && (
                <div className="text-center text-red-400 bg-red-900/20 p-4 rounded-lg">
                    <AlertCircle className="mx-auto h-8 w-8 mb-2" />
                    {error}
                </div>
            )}

            {!loading && !error && (
                <div className="space-y-4">
                    {globalIndexData.length === 0 ? (
                        <p className="text-center text-slate-400 mt-8">Şu anda gösterilecek veri bulunmamaktadır.</p>
                    ) : (
                        globalIndexData.map((item, index) => {
                            const { icon, textColor, borderColor, bgColor } = getCardStyle();
                            return (
                                <motion.div
                                    key={item.id}
                                    initial={{ opacity: 0, x: -20 }}
                                    animate={{ opacity: 1, x: 0 }}
                                    transition={{ duration: 0.5, delay: index * 0.05 }}
                                >
                                    <Card className={`${borderColor} ${bgColor}`}>
                                        <CardHeader className="flex flex-row items-center justify-between p-4">
                                            <CardTitle className="text-base font-semibold text-white">
                                                {item.match_info || 'İmza Maçı'}
                                            </CardTitle>
                                            <div className="text-xs text-slate-400">
                                                {new Date(item.display_date).toLocaleDateString('tr-TR', { day: '2-digit', month: 'long', year: 'numeric' })}
                                            </div>
                                        </CardHeader>
                                        <CardContent className="p-4 pt-0">
                                            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center space-y-3 sm:space-y-0">
                                                <div className="text-center">
                                                    <p className="text-xs text-slate-400 mb-1">Tahmin</p>
                                                    <p className="text-lg font-bold text-blue-300">Kilitli</p>
                                                </div>
                                                <div className="flex items-center space-x-2 bg-slate-800/50 px-3 py-1.5 rounded-full">
                                                    {icon}
                                                    <span className={`font-semibold text-sm ${textColor}`}>
                                                        İmza Maçı
                                                    </span>
                                                </div>
                                            </div>
                                        </CardContent>
                                    </Card>
                                </motion.div>
                            );
                        })
                    )}
                </div>
            )}
        </div>
    );
};

export default GlobalIndexPage;
