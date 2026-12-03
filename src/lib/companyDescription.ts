// A researched description can carry a short first line followed by any number of detail lines.
// Older imports also use a dash, a separate sentence, or a qualifying clause after the company type.
function shortPhrase(value: string) {
  return value.length > 0 && value.length <= 72 && value.split(/\s+/).length <= 9;
}

export function companyDescriptionParts(description = '', category = '') {
  const text = description.trim();
  if (!text) return {headline: '', details: ''};

  const lineBreak = /[\r\n]+/.exec(text);
  if (lineBreak && shortPhrase(text.slice(0, lineBreak.index).trim())) {
    return {headline: text.slice(0, lineBreak.index).trim(), details: text.slice(lineBreak.index + lineBreak[0].length).trim()};
  }
  const boundary = /[ \t]+[—–][ \t]+|(?<=[.!?])[ \t]+(?=[\p{Lu}\p{Sc}\d])/u.exec(text);
  const opening = (boundary ? text.slice(0, boundary.index) : text).trim();
  const clause = /^(.+?\b(?:provider|supplier|manufacturer|distributor|retailer|operator|consultancy|agency|publisher|firm|group|brand))\s+(?=(?:supplying|providing|serving|selling|sourcing|operating|specialising|offering|trading|organising)\b)/i.exec(opening);
  if (clause && shortPhrase(clause[1])) {
    return {headline: clause[1], details: text.slice(clause[0].length).trim()};
  }
  if (shortPhrase(opening) && !/[\r\n]/.test(opening) && !/^(?:[A-Z]\.)+$/u.test(opening)) {
    return {headline: opening, details: boundary ? text.slice(boundary.index + boundary[0].length).trim() : ''};
  }

  const industry = category.trim();
  const usable = shortPhrase(industry) && !/^(?:other|unknown|unclassified|needs classification|not recorded)\b/i.test(industry);
  return {headline: usable ? industry : '', details: text};
}
