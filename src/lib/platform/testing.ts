import type { AuthPort, PdfPort } from './ports';

export interface FakeAuth extends AuthPort {
  enrolled: boolean;
  succeed: boolean;
  prompts: string[];
}

export function fakeAuth(o: Partial<Pick<FakeAuth, 'enrolled' | 'succeed'>> = {}): FakeAuth {
  const f: FakeAuth = {
    enrolled: o.enrolled ?? true,
    succeed: o.succeed ?? true,
    prompts: [],
    available: async () => f.enrolled,
    authenticate: async (reason) => {
      f.prompts.push(reason);
      return f.succeed;
    },
  };
  return f;
}

export interface FakePdf extends PdfPort {
  rendered: string[];
  shared: { uri: string; title: string }[];
  failRender: boolean;
}

export function fakePdf(): FakePdf {
  const f: FakePdf = {
    rendered: [],
    shared: [],
    failRender: false,
    render: async (html) => {
      if (f.failRender) throw new Error('render failed');
      f.rendered.push(html);
      return `file:///summary-${f.rendered.length}.pdf`;
    },
    share: async (uri, title) => {
      f.shared.push({ uri, title });
    },
  };
  return f;
}
