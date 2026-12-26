import type { Metadata } from 'next';
import StudyClient from './StudyClient';

export const metadata: Metadata = {
  title: 'Study',
  description: 'Read and annotate PDFs',
};

export default function StudyPage() {
  return <StudyClient />;
}
