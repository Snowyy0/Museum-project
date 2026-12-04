// Beta-Bernoulli beliefs: a + b - 2 pieces of evidence, starting from a uniform prior Beta(1, 1).

export interface Beta { a: number; b: number }

export const PRIOR: Beta = { a: 1, b: 1 };

export function mean (x: Beta | undefined): number
{
    const v = x ?? PRIOR;
    return v.a / (v.a + v.b);
}

export function evidence (x: Beta | undefined): number
{
    const v = x ?? PRIOR;
    return v.a + v.b - 2;
}

export function update (x: Beta | undefined, success: number, failure: number): Beta
{
    const v = x ?? PRIOR;
    return { a: v.a + success, b: v.b + failure };
}

export type Rand = () => number;
