import React from 'react';
import { motion } from 'framer-motion';
import { ExternalLink } from 'lucide-react';
import { useToast } from '@/components/ui/use-toast';
import { Button } from '@/components/ui/button';

const ServiceCatalogPage = () => {
    const { toast } = useToast();

    const handleNotImplemented = () => {
        toast({
            title: "🚧 Bu özellik henüz hazır değil!",
            description: "Ama endişelenme! Bir sonraki komutunda bu özelliği isteyebilirsin! 🚀",
        });
    };

    return (
        <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            transition={{ duration: 0.3 }}
            className="container mx-auto px-4 py-8"
        >
            <div className="flex flex-col items-center justify-center min-h-[60vh] text-center">
                <h1 className="text-4xl font-bold text-slate-100 mb-4">Hizmet Kataloğu</h1>
                <p className="text-lg text-slate-400 max-w-2xl mb-8">
                    Bu sayfa şu anda yapım aşamasındadır. Yakında burada sunacağımız tüm hizmetlerin ve özelliklerin bir listesini bulacaksınız.
                </p>
                <Button onClick={handleNotImplemented}>
                    <ExternalLink className="mr-2 h-4 w-4" />
                    Daha Fazla Bilgi İste
                </Button>
            </div>
        </motion.div>
    );
};

export default ServiceCatalogPage;