
import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '@/lib/supabaseClient';
import { useAuth } from '@/hooks/useAuth';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToast } from '@/components/ui/use-toast';
import { Loader2, PlusCircle, AlertTriangle } from 'lucide-react';
import { motion } from 'framer-motion';
import { validateText } from '@/lib/inputValidation';
import { sanitizeInput } from '@/lib/xssProtection.jsx';
import { buildSessionDraftKey, clearSessionDraft, readSessionDraft, writeSessionDraft } from '@/lib/sessionDraft.js';
import { createForumThreadWithPost, fetchForumCategories } from '@/infrastructure/api/forum.api.js';

const CreateThreadPage = () => {
    const [title, setTitle] = useState('');
    const [content, setContent] = useState('');
    const [categoryId, setCategoryId] = useState('');
    const [categories, setCategories] = useState([]);
    const [loading, setLoading] = useState(false);
    const [validationErrors, setValidationErrors] = useState({});
    const { user, profile } = useAuth();
    const navigate = useNavigate();
    const { toast } = useToast();
    const draftKey = buildSessionDraftKey('create-thread', user?.id);

    useEffect(() => {
        if (!user?.id) return;
        const draft = readSessionDraft(draftKey, null);
        if (!draft) return;
        setTitle(draft.title || '');
        setContent(draft.content || '');
        setCategoryId(draft.categoryId || '');
    }, [draftKey, user?.id]);

    useEffect(() => {
        if (!user?.id) return;
        writeSessionDraft(draftKey, { title, content, categoryId });
    }, [categoryId, content, draftKey, title, user?.id]);

    useEffect(() => {
        if (!profile?.can_create_thread) {
            toast({
                title: 'Yetkiniz Yok',
                description: 'Yeni başlık oluşturma yetkiniz bulunmamaktadır.',
                variant: 'destructive',
            });
            navigate('/forum');
        }

        const fetchCategories = async () => {
            const { data, error } = await fetchForumCategories();
            if (error) {
                console.error("Error fetching categories:", error);
            } else {
                setCategories(data);
            }
        };
        fetchCategories();
    }, [profile, navigate, toast]);

    const validateForm = () => {
        const errors = {};
        
        const titleValidation = validateText(title, { minLength: 5, maxLength: 200 });
        if (!titleValidation.isValid) {
            errors.title = titleValidation.error;
        }
        
        const contentValidation = validateText(content, { minLength: 10, maxLength: 5000 });
        if (!contentValidation.isValid) {
            errors.content = contentValidation.error;
        }
        
        if (!categoryId) {
            errors.category = 'Kategori seçimi zorunludur';
        }
        
        setValidationErrors(errors);
        return Object.keys(errors).length === 0;
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        
        if (!validateForm()) {
            toast({ 
                title: "Validasyon Hatası", 
                description: "Lütfen form hatalarını düzeltin.", 
                variant: "destructive" 
            });
            return;
        }
        
        setLoading(true);

        try {
            // Sanitize inputs before database insertion
            const sanitizedTitle = sanitizeInput(title);
            const sanitizedContent = sanitizeInput(content);
            
            const { data, error } = await createForumThreadWithPost({
                title: sanitizedTitle,
                categoryId,
                content: sanitizedContent,
            });

            if (error) throw error;
            const createdThread = Array.isArray(data) ? data[0] : data;
            if (!createdThread?.thread_id) {
                throw new Error('Baslik olusturulamadi.');
            }

            toast({ title: "Başarılı!", description: "Başlığınız oluşturuldu." });
            clearSessionDraft(draftKey);
            navigate(`/forum/thread/${createdThread.thread_id}`);

        } catch (error) {
            console.error("Error creating thread:", error);
            toast({ 
                title: "Hata", 
                description: "Başlık oluşturulurken bir hata oluştu: " + error.message, 
                variant: "destructive" 
            });
        } finally {
            setLoading(false);
        }
    };
    
    if (!profile) {
        return <div className="flex justify-center items-center h-screen"><Loader2 className="h-8 w-8 animate-spin text-white" /></div>;
    }

    if (!profile.can_create_thread) {
        return (
             <div className="container mx-auto max-w-3xl p-4 md:p-6 text-center text-white">
                <AlertTriangle className="mx-auto h-12 w-12 text-yellow-400" />
                <h1 className="mt-4 text-2xl font-bold">Erişim Reddedildi</h1>
                <p className="mt-2 text-slate-300">Bu sayfayı görüntüleme veya yeni başlık oluşturma yetkiniz yok.</p>
                <Button onClick={() => navigate('/forum')} className="mt-6">Foruma Geri Dön</Button>
            </div>
        );
    }

    return (
        <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.5 }}
            className="container mx-auto max-w-3xl p-4 md:p-6"
        >
            <div className="bg-gray-800/50 border border-gray-700 rounded-lg p-6 text-white">
                <h1 className="text-2xl font-bold mb-6">Yeni Başlık Oluştur</h1>
                <form onSubmit={handleSubmit} className="space-y-6">
                    <div>
                        <label htmlFor="category" className="block text-sm font-medium mb-2">Kategori</label>
                         <Select onValueChange={setCategoryId} value={categoryId}>
                            <SelectTrigger id="category" className="w-full bg-gray-900 border-gray-600">
                                <SelectValue placeholder="Bir kategori seçin..." />
                            </SelectTrigger>
                            <SelectContent className="bg-gray-800 border-gray-700 text-white">
                                <SelectGroup>
                                    <SelectLabel>Kategoriler</SelectLabel>
                                    {categories.map((cat) => (
                                        <SelectItem key={cat.id} value={cat.id.toString()}>
                                            {cat.name}
                                        </SelectItem>
                                    ))}
                                </SelectGroup>
                            </SelectContent>
                        </Select>
                        {validationErrors.category && (
                            <p className="text-xs text-red-400 mt-1">{validationErrors.category}</p>
                        )}
                    </div>
                    <div>
                        <label htmlFor="title" className="block text-sm font-medium mb-2">Başlık</label>
                        <Input
                            id="title"
                            value={title}
                            onChange={(e) => {
                                setTitle(e.target.value);
                                setValidationErrors({ ...validationErrors, title: null });
                            }}
                            placeholder="Başlığınızı buraya yazın..."
                            className="bg-gray-900 border-gray-600 focus:ring-red-500 text-white"
                        />
                        {validationErrors.title && (
                            <p className="text-xs text-red-400 mt-1">{validationErrors.title}</p>
                        )}
                    </div>
                    <div>
                        <label htmlFor="content" className="block text-sm font-medium mb-2">İçerik</label>
                        <Textarea
                            id="content"
                            value={content}
                            onChange={(e) => {
                                setContent(e.target.value);
                                setValidationErrors({ ...validationErrors, content: null });
                            }}
                            placeholder="Mesajınızı buraya yazın..."
                            rows={8}
                            className="bg-gray-900 border-gray-600 focus:ring-red-500 text-white"
                        />
                        {validationErrors.content && (
                            <p className="text-xs text-red-400 mt-1">{validationErrors.content}</p>
                        )}
                    </div>
                    <div className="flex justify-end">
                        <Button
                            type="submit"
                            disabled={loading}
                            className="bg-gradient-to-r from-red-600 to-orange-500 hover:from-red-700 hover:to-orange-600 text-white"
                        >
                            {loading ? (
                                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                            ) : (
                                <PlusCircle className="mr-2 h-4 w-4" />
                            )}
                            Başlığı Oluştur
                        </Button>
                    </div>
                </form>
            </div>
        </motion.div>
    );
};

export default CreateThreadPage;
