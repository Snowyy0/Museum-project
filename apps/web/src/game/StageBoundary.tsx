import { Component, type ReactNode } from 'react';

export function StageFallback ()
{
    return <div className="stage__message" role="status">
        <p>La scène animée est indisponible. Tu peux poursuivre avec les commandes du lieu ou la vue en liste.</p>
        <a className="btn btn--primary" href="/expositions">Vue en liste</a>
    </div>;
}

export class StageBoundary extends Component<{ children: ReactNode }, { failed: boolean }>
{
    state = { failed: false };

    static getDerivedStateFromError (): { failed: boolean }
    {
        return { failed: true };
    }

    render (): ReactNode
    {
        return this.state.failed ? <StageFallback /> : this.props.children;
    }
}
