/** Start a random practice set (J21): pick a topic and a size; Predict then walks the set. */
import { useId, useState } from 'react';
import { uiClasses } from '@repo/platform/ui';
import { DEFAULT_SET_SIZE, SET_SIZES, type SetTopic } from '../practice-set';

export function PracticeSetPicker({
  topics,
  onStart,
}: {
  topics: readonly { topic: SetTopic; label: string; count: number }[];
  onStart(topic: SetTopic, size: number): void;
}) {
  const [topic, setTopic] = useState<SetTopic>('all');
  const [size, setSize] = useState<number>(DEFAULT_SET_SIZE);
  const topicId = useId();
  const sizeId = useId();
  if (topics.length === 0 || topics[0]!.count === 0) {
    return <p className="text-xs text-slate-500">No questions yet: practice sets need quizzes.</p>;
  }
  const available = topics.find((t) => t.topic === topic)?.count ?? 0;
  return (
    <section
      data-testid="practice-set-picker"
      aria-label="Random practice set"
      className="flex flex-col gap-1.5 rounded border border-slate-200 p-2 text-xs dark:border-slate-700"
    >
      <h3 className="font-semibold">Random practice set</h3>
      <div className="flex flex-wrap items-end gap-2">
        <label htmlFor={topicId} className="flex flex-col gap-0.5">
          <span className="text-slate-600 dark:text-slate-300">Topic</span>
          <select
            id={topicId}
            value={topic}
            onChange={(e) => setTopic(e.target.value as SetTopic)}
            className={uiClasses.field}
          >
            {topics.map((t) => (
              <option key={t.topic} value={t.topic}>
                {t.label} ({t.count})
              </option>
            ))}
          </select>
        </label>
        <label htmlFor={sizeId} className="flex flex-col gap-0.5">
          <span className="text-slate-600 dark:text-slate-300">Questions</span>
          <select
            id={sizeId}
            value={size}
            onChange={(e) => setSize(Number(e.target.value))}
            className={uiClasses.field}
          >
            {SET_SIZES.map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </label>
        <button type="button" className={uiClasses.primary} onClick={() => onStart(topic, size)}>
          Start a set of {Math.min(size, available)}
        </button>
      </div>
    </section>
  );
}
