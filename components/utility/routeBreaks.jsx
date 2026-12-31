// A job's route as the sheet writes it ("BETPA>VVSPA>…", up to 100+
// characters) has no spaces, so on a phone it's one word wider than the
// screen. This lets the line break after each ">" rather than mid-code. Show
// it with `overflowWrap: 'anywhere'`, for any other long run.
export const withRouteBreaks = (text) =>
  String(text ?? '')
    .split('>')
    .flatMap((part, i, parts) =>
      i < parts.length - 1 ? [`${part}>`, <wbr key={i} />] : [part]
    );
