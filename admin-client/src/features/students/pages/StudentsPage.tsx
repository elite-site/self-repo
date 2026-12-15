import React, { useState, useCallback } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { StudentsTable } from '../components/StudentsTable';
import { StudentDetailPage } from './StudentDetailPage';
import { ACTIVE_EVENT_ID } from '@/shared/layout/Sidebar';
import { useReducedMotion } from '@/shared/hooks/useReducedMotion';

type DocumentWithViewTransition = Document & {
  startViewTransition?: (callback: () => void) => { finished: Promise<void> };
};

export const StudentsPage: React.FC = () => {
  const { studentId: paramStudentId } = useParams<{ studentId?: string }>();
  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(null);
  const navigate = useNavigate();
  const shouldReduce = useReducedMotion();

  const runTransition = useCallback(
    (action: () => void) => {
      if (shouldReduce || typeof document === 'undefined') {
        action();
        return;
      }
      const doc = document as DocumentWithViewTransition;
      if (typeof doc.startViewTransition === 'function') {
        doc.startViewTransition(action);
      } else {
        action();
      }
    },
    [shouldReduce],
  );

  const currentId = paramStudentId || selectedStudentId;

  if (currentId) {
    return (
      <StudentDetailPage
        studentId={currentId}
        onBack={() => {
          runTransition(() => {
            setSelectedStudentId(null);
            navigate('/admin/students');
          });
        }}
      />
    );
  }

  return (
    <StudentsTable
      activeEventId={ACTIVE_EVENT_ID}
      onSelectStudent={(id) => {
        runTransition(() => {
          setSelectedStudentId(id);
          navigate(`/admin/students/${id}`);
        });
      }}
    />
  );
};

export default StudentsPage;
