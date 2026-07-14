import React, { useState } from 'react';
import DateTimeline from '@/components/DateTimeline.jsx';
import ErrorBoundary from '@/components/ErrorBoundary.jsx';
import WhatsappRollSection from '@/components/home/WhatsappRollSection.jsx';
import GununKombinesiSection from '@/components/home/GununKombinesiSection.jsx';
import PlayerPredictionsSection from '@/components/home/PlayerPredictionsSection.jsx';

export default function DateTimelinePage() {
    const [selectedDate, setSelectedDate] = useState(() => new Date());
    const [baseDate] = useState(() => new Date());

    return (
        <main className="container mx-auto px-4 md:px-6 lg:px-8 py-8 md:py-12 space-y-8 min-h-screen">
            <div className="py-2 mb-6">
                <DateTimeline selectedDate={selectedDate} onDateChange={setSelectedDate} baseDate={baseDate} />
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 w-full mb-8">
                <div className="space-y-6 corporate-card-bg rounded-2xl shadow-2xl p-4 md:p-6 lg:p-8 border border-blue-900/20 ring-1 ring-white/5">
                    <ErrorBoundary>
                        <GununKombinesiSection selectedDate={selectedDate} />
                    </ErrorBoundary>
                </div>
                <div className="space-y-6 corporate-card-bg rounded-2xl shadow-2xl p-4 md:p-6 lg:p-8 border border-blue-900/20 ring-1 ring-white/5">
                    <ErrorBoundary>
                        <WhatsappRollSection selectedDate={selectedDate} />
                    </ErrorBoundary>
                </div>
            </div>

            <div className="w-full">
                <ErrorBoundary>
                    <PlayerPredictionsSection selectedDate={selectedDate} />
                </ErrorBoundary>
            </div>
        </main>
    );
}