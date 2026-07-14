/**
 * UpdatePasswordPage — Route: /update-password (Public)
 * For users arriving via a Supabase password-reset email link.
 * The page validates the recovery session from onAuthStateChange before allowing a password update.
 *
 * ⚠️  NOT the same as PasswordChangePage (/sifre-degistir).
 * See PasswordChangePage.jsx for logged-in users changing their own password.
 */
import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useToast } from '@/components/ui/use-toast';
import { Card, CardHeader, CardTitle, CardContent, CardDescription, CardFooter } from '@/components/ui/card';
import { Loader2, Lock, KeyRound } from 'lucide-react';
import { motion } from 'framer-motion';

const UpdatePasswordPage = () => {
    const { user, updateUserPassword, isSubmitting, setIsSubmitting } = useAuth();
    const [password, setPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const navigate = useNavigate();
    const { toast } = useToast();

    useEffect(() => {
        // If the user somehow lands here without being in the recovery flow,
        // (i.e., no user object after the onAuthStateChange has fired), redirect them.
        if (!user) {
            // A small delay to allow auth state to settle.
            const timer = setTimeout(() => {
                if(!user) {
                    toast({
                        title: "Geçersiz Oturum",
                        description: "Şifre güncellemek için geçerli bir oturum bulunamadı.",
                        variant: "destructive"
                    });
                    navigate('/');
                }
            }, 1500);
            return () => clearTimeout(timer);
        }
    }, [user, navigate, toast]);

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (password !== confirmPassword) {
            toast({
                title: 'Hata',
                description: 'Şifreler eşleşmiyor.',
                variant: 'destructive',
            });
            return;
        }
        if (password.length < 6) {
            toast({
                title: 'Hata',
                description: 'Şifreniz en az 6 karakter olmalıdır.',
                variant: 'destructive',
            });
            return;
        }

        setIsSubmitting(true);
        const { error } = await updateUserPassword(password);

        if (error) {
            toast({
                title: 'Şifre Güncellenemedi',
                description: error.message,
                variant: 'destructive',
            });
        } else {
            toast({
                title: 'Başarılı!',
                description: 'Şifreniz başarıyla güncellendi. Ana sayfaya yönlendiriliyorsunuz.',
                className: 'bg-green-600 text-white',
            });
            navigate('/');
        }
        setIsSubmitting(false);
    };

    if (!user) {
        return (
             <div className="flex justify-center items-center h-screen">
                <Loader2 className="h-16 w-16 animate-spin text-green-400" />
            </div>
        )
    }

    return (
        <div className="flex items-center justify-center min-h-[70vh] p-4">
            <motion.div
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.5, ease: "easeOut" }}
            >
                <Card className="w-full max-w-md gradient-bg border-green-500/20 shadow-2xl">
                    <CardHeader className="text-center">
                        <KeyRound className="mx-auto h-12 w-12 text-green-400 mb-4" />
                        <CardTitle className="text-2xl font-bold bg-gradient-to-r from-green-400 to-blue-500 bg-clip-text text-transparent">
                            Yeni Şifre Belirle
                        </CardTitle>
                        <CardDescription className="text-slate-400 pt-2">
                            Lütfen yeni şifrenizi girin.
                        </CardDescription>
                    </CardHeader>
                    <CardContent>
                        <form onSubmit={handleSubmit} className="space-y-6">
                            <div className="relative">
                                <Lock className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                                <Input
                                    type="password"
                                    placeholder="Yeni Şifre"
                                    value={password}
                                    onChange={(e) => setPassword(e.target.value)}
                                    className="pl-10"
                                    required
                                    disabled={isSubmitting}
                                />
                            </div>
                             <div className="relative">
                                <Lock className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                                <Input
                                    type="password"
                                    placeholder="Yeni Şifreyi Onayla"
                                    value={confirmPassword}
                                    onChange={(e) => setConfirmPassword(e.target.value)}
                                    className="pl-10"
                                    required
                                    disabled={isSubmitting}
                                />
                            </div>
                            <Button type="submit" className="w-full bg-gradient-to-r from-green-500 to-green-600 hover:from-green-600 hover:to-green-700" disabled={isSubmitting}>
                                {isSubmitting ? (
                                    <>
                                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                        Güncelleniyor...
                                    </>
                                ) : "Şifreyi Güncelle"}
                            </Button>
                        </form>
                    </CardContent>
                    <CardFooter>
                         <p className="text-xs text-slate-500 text-center w-full">Güvenliğiniz için bu sayfadan ayrıldıktan sonra tekrar erişemezsiniz.</p>
                    </CardFooter>
                </Card>
            </motion.div>
        </div>
    );
};

export default UpdatePasswordPage;