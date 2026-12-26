import { useNavigate } from 'react-router';
import { Segmented } from './parts';
import { PLANS_PATH } from './plans';

const TABS = [
  { id: 'daily', name: 'Dia a dia' },
  { id: 'planned', name: 'Planejadas' },
] as const;

export function ListTabs({ current }: { current: (typeof TABS)[number]['id'] }) {
  const navigate = useNavigate();
  return (
    <Segmented
      label="Tipo de feira"
      options={TABS}
      value={current}
      onChange={(id) => void navigate(id === 'daily' ? '/lista' : PLANS_PATH, { replace: true })}
    />
  );
}
