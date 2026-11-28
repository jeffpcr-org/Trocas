import { Redirect } from 'expo-router';
import { useSession } from '@/features/session';

/**
 * "/" sends the person where they belong: the board once somebody is picked, the picker before that.
 * It renders nothing itself.
 */
export default function Index() {
  const { identity } = useSession();
  return <Redirect href={identity === null ? '/identity' : '/board'} />;
}
