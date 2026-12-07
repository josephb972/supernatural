import { fireEvent, render, screen } from '@testing-library/react-native';
import { usePreventScreenCapture } from 'expo-screen-capture';
import { Text } from 'react-native';

import { createTestRepos } from '@/db/testing/nodeSqlite';
import { LockProvider, PassportGate } from '@/features/passport';
import { PlatformProvider } from '@/lib/platform/context';
import { fakeAuth } from '@/lib/platform/testing';
import { RepositoriesProvider } from '@/lib/repositories';

jest.mock('expo-screen-capture', () => ({ usePreventScreenCapture: jest.fn() }));

describe('passport screen security', () => {
  it('blocks screenshots and screen recording only while health details are showing', async () => {
    const { repos } = await createTestRepos();
    const auth = fakeAuth({ succeed: false });
    await render(
      <RepositoriesProvider repos={repos}>
        <PlatformProvider auth={auth} pdf={null}>
          <LockProvider>
            <PassportGate>
              <Text>Secret details</Text>
            </PassportGate>
          </LockProvider>
        </PlatformProvider>
      </RepositoriesProvider>,
    );
    expect(await screen.findByRole('header', { name: 'Your passport is locked' })).toBeTruthy();
    expect(usePreventScreenCapture).not.toHaveBeenCalled();

    auth.succeed = true;
    await fireEvent.press(screen.getByRole('button', { name: 'Unlock' }));
    expect(await screen.findByText('Secret details')).toBeTruthy();
    expect(usePreventScreenCapture).toHaveBeenCalledWith('lumen-passport');
  });
});
