import { useState, type FormEvent } from 'react';
import { Sparkles } from 'lucide-react';
import { api, extractApiError } from '../../services/api.ts';
import { formatDateTime } from '../../utils/format.ts';

interface InsightEntry {
  id: string;
  question: string;
  answer: string;
  dataSnapshotAt: string;
  sourceNote: string;
}

const STARTER_PROMPTS = [
  'Summarize my inventory.',
  'Which category has the most stock?',
  'What are my lowest-stock designs?',
  'Compare gold and silver inventory.',
  'Give me a monthly inventory summary.',
];

export function AdminAiInsightsPage() {
  const [question, setQuestion] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [entries, setEntries] = useState<InsightEntry[]>([]);

  const ask = async (text: string) => {
    const q = text.trim();
    if (q.length < 3) return;
    setLoading(true);
    setError('');
    try {
      const res = await api.post<{
        question: string;
        answer: string;
        dataSnapshotAt: string;
        sourceNote: string;
      }>('/ai/insights', { question: q });

      setEntries((prev) => [
        {
          id: `${Date.now()}`,
          question: res.data.question,
          answer: res.data.answer,
          dataSnapshotAt: res.data.dataSnapshotAt,
          sourceNote: res.data.sourceNote,
        },
        ...prev,
      ]);
      setQuestion('');
    } catch (err) {
      setError(extractApiError(err, 'Aurelia Intelligence is currently unavailable.'));
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void ask(question);
  };

  return (
    <div className="space-y-6">
      <div className="border-b border-[#E5DFD3] pb-5">
        <div className="flex items-center gap-2">
          <Sparkles className="h-5 w-5 text-[#7E6028]" aria-hidden="true" />
          <h1 className="font-editorial text-3xl font-semibold text-[#141311] sm:text-4xl">
            Aurelia Intelligence
          </h1>
        </div>
        <p className="mt-1 text-xs text-[#5F594F]">
          Ask business and inventory questions grounded strictly in authorized live database aggregates. AI cannot alter inventory or metal rates.
        </p>
      </div>

      <section className="border border-[#E5DFD3] bg-white p-6">
        <form onSubmit={handleSubmit} className="flex flex-col gap-3 sm:flex-row">
          <label htmlFor="ai-admin-q" className="sr-only">Ask an inventory question</label>
          <input
            id="ai-admin-q"
            type="text"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="Ask about stock distribution, low-stock alerts, or material comparison…"
            className="flex-1 border border-[#D8D0C0] bg-[#FAF9F6] px-4 py-2.5 text-sm focus:border-[#7E6028] focus:bg-white"
          />
          <button
            type="submit"
            disabled={loading || question.trim().length < 3}
            className="bg-[#141311] px-6 py-2.5 text-sm font-medium text-[#FAF9F6] hover:bg-[#2A2722] disabled:opacity-50 whitespace-nowrap cursor-pointer"
          >
            {loading ? 'Analyzing…' : 'Generate Insight'}
          </button>
        </form>

        <div className="mt-4 flex flex-wrap gap-2">
          {STARTER_PROMPTS.map((prompt) => (
            <button
              key={prompt}
              type="button"
              disabled={loading}
              onClick={() => void ask(prompt)}
              className="border border-[#E5DFD3] bg-[#FAF9F6] px-3 py-1.5 text-xs text-[#141311] hover:border-[#C8A860] cursor-pointer disabled:opacity-50"
            >
              {prompt}
            </button>
          ))}
        </div>

        {error && (
          <div className="mt-4 border border-[#E6C5BE] bg-[#FDF5F3] px-4 py-3 text-xs text-[#8C3B2B]" role="alert">
            {error}
          </div>
        )}
      </section>

      {entries.length === 0 ? (
        <div className="border border-dashed border-[#D8D0C0] bg-white/70 px-6 py-14 text-center text-sm text-[#5F594F]">
          Select a prompt above or enter a question to generate an executive briefing from your live inventory data.
        </div>
      ) : (
        <div className="space-y-5">
          {entries.map((entry) => (
            <article key={entry.id} className="border border-[#E5DFD3] bg-white p-6">
              <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#EFECE5] pb-3">
                <h2 className="font-editorial text-2xl font-semibold text-[#141311]">{entry.question}</h2>
                <span className="text-xs text-[#5F594F] tabular-nums">{formatDateTime(entry.dataSnapshotAt)}</span>
              </div>
              <div className="mt-4 whitespace-pre-wrap text-sm leading-relaxed text-[#2D2923]">
                {entry.answer}
              </div>
              <p className="mt-4 border-t border-[#EFECE5] pt-3 text-[11px] text-[#7E6028]">
                {entry.sourceNote}
              </p>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
