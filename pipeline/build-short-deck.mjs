// Builds the short deck from the 3-minute pitch deck: its cover (reworded), its slides 3 and 4, the engine sheet,
// and a closing slide that links to the page itself and to the video demo.
// Usage: node pipeline/build-short-deck.mjs <pitch deck.html> <engine_sheet.html> <page address> <video address> <output.html>
// The cover's picture is slides/cover_scroll.jpg beside the engine sheet: the long scroll of the first history, scaled down.
import filesystem from 'node:fs';
import path from 'node:path';

const [pitchDeckPath, engineSheetPath, pageAddress, highlightVideoAddress, outputPath] = process.argv.slice(2);
const pitchDeck = filesystem.readFileSync(pitchDeckPath, 'utf8');
const engineSheet = filesystem.readFileSync(engineSheetPath, 'utf8');
const SLIDE_OPENING = '<section class="deck-slide"';
const KEPT_PITCH_SLIDE_NUMBERS = [1, 3, 4];

const firstSlideStart = pitchDeck.indexOf(SLIDE_OPENING);
const lastSlideEnd = pitchDeck.lastIndexOf('</section>') + '</section>'.length;
const deckHead = pitchDeck.slice(0, firstSlideStart);
const deckTail = pitchDeck.slice(lastSlideEnd);
const pitchSlides = pitchDeck.slice(firstSlideStart, lastSlideEnd).split(SLIDE_OPENING).slice(1).map(function (slideRest) { return SLIDE_OPENING + slideRest; });

function escapeAttribute(text) { return text.replace(/&/g, '&amp;').replace(/"/g, '&quot;'); }
function slideOf(label, speakerNotes, content) {
  return SLIDE_OPENING + ' id="0" aria-roledescription="slide" aria-label="Slide 0 of 0" data-document-role="page" data-label="' + escapeAttribute(label) + '" data-speaker-notes="' + escapeAttribute(speakerNotes) + '">'
    + '<div class="deck-fit"><div class="deck-scaler"><div style="width: 1920px; height: 1080px; position: relative; background: rgb(242, 237, 226); overflow: clip; contain: paint;" class="slide" data-canvas-width="1920" data-canvas-height="1080">'
    + content + '</div></div></div></section>';
}

const coverSlide = pitchSlides[0];
const COVER_OLD_WORDS = '>115 futures of an AI-altered world, 2027–2085, each one played out choice by choice.';
const COVER_NEW_WORDS = '>Algorithmic futures of an AI-altered world, 2001–2100';
// The cover's text block: its line under the title is set smaller, and the block sits further left and is narrower,
// leaving room for the scroll.
const COVER_TEXT_REPLACEMENTS = [
  // The line under the title is the subtitle: it sits close under the title, and the authors stand apart below.
  // The subtitle and the author lines share one size and one line spacing.
  ['font-size: 44px; font-weight: 400; line-height: 1.25; color: rgb(74, 67, 59); margin: 40px 0px 0px;', 'font-size: 24px; font-weight: 400; line-height: 1.7; color: rgb(74, 67, 59); margin: 14px 0px 0px;'],
  ['font-size: 24px; font-weight: 400; line-height: 1.2; color: rgb(27, 24, 20); margin: 56px 0px 0px;', 'font-size: 24px; font-weight: 400; line-height: 1.7; color: rgb(27, 24, 20); margin: 52px 0px 0px;'],
  ['padding: 128px', 'padding: 128px 128px 128px 72px'],
  // The red line over the title, a little smaller so it stays on one line in the narrower block.
  ['font-size: 24px; font-weight: 500; line-height: 1.2; color: rgb(184, 38, 28)', 'font-size: 21px; font-weight: 500; line-height: 1.2; color: rgb(184, 38, 28)'],
  ['min-width: 900px; min-height: 0px; max-width: 900px', 'min-width: 730px; min-height: 0px; max-width: 730px'],
];
function withCoverTextBlock(slide) {
  return COVER_TEXT_REPLACEMENTS.reduce(function (changedSlide, replacement) {
    if (changedSlide.split(replacement[0]).length !== 2) throw new Error('The cover no longer has: ' + replacement[0]);
    return changedSlide.replace(replacement[0], replacement[1]);
  }, slide);
}
if (coverSlide.split(COVER_OLD_WORDS).length !== 2) throw new Error('The cover no longer says "115 futures".');
// On the cover each author stands on a line of their own, with what they do after the name.
const COVER_OLD_AUTHORS = '>Qian Li · Minglu Zhong<';
if (coverSlide.split(COVER_OLD_AUTHORS).length !== 2) throw new Error('The cover no longer has the authors line.');
const AUTHORS = [
  { name: 'Qian Li', roles: 'Architect, Writer, Creative Technologist' },
  { name: 'Minglu Zhong', roles: 'Curator, Illustrator, Creative Technologist' },
];
const authorsMarkup = AUTHORS.map(function (author) {
  return '<span style="display: block; line-height: 1.7;">' + author.name
    + '<span style="text-transform: none; letter-spacing: 0.5px; color: rgb(74, 67, 59); margin-left: 18px;">' + author.roles + '</span></span>';
}).join('');
// The cover's drawing gives way to the long scroll of the first history, as tall as the slide and against its right edge.
// The scroll is drawn on the slide's own colour (qa/long-scroll.mjs with paper=#f2ede2), so it has no visible edge.
// The scroll is larger than the slide and runs off it at the top, the bottom and the right.
const COVER_PICTURE_HEIGHT_PIXELS = 1300;
const COVER_PICTURE_TOP_PIXELS = -110;
const COVER_PICTURE_RIGHT_PIXELS = -110;
const coverPictureBytes = filesystem.readFileSync(path.join(path.dirname(engineSheetPath), 'cover_scroll.jpg'));
// A JPEG stores its size after the SOF0/SOF2 marker: two bytes of height, then two of width.
function jpegSize(bytes) {
  for (let position = 2; position < bytes.length;) {
    const marker = bytes[position + 1];
    if (marker === 0xC0 || marker === 0xC2) return { height: bytes.readUInt16BE(position + 5), width: bytes.readUInt16BE(position + 7) };
    position += 2 + bytes.readUInt16BE(position + 2);
  }
  throw new Error('Not a JPEG the size can be read from.');
}
const coverPictureSize = jpegSize(coverPictureBytes);
const coverPictureWidthPixels = Math.round(COVER_PICTURE_HEIGHT_PIXELS * coverPictureSize.width / coverPictureSize.height);
function withCoverPicture(slide) {
  const pictureStart = slide.indexOf('<img data-img-path="0.1.0"');
  const pictureEnd = slide.indexOf('>', pictureStart) + 1;
  if (pictureStart < 0) throw new Error('The cover no longer has its picture.');
  const picture = '<img data-img-path="0.1.0" data-node-path="0.1.0" alt="The whole sheet of one simulated future, from the real past at the top, across the red line marked We are here, down to the Great Collapse." draggable="false" src="data:image/jpeg;base64,'
    + coverPictureBytes.toString('base64') + '" style="width: ' + coverPictureWidthPixels + 'px; height: ' + COVER_PICTURE_HEIGHT_PIXELS + 'px; max-width: none; display: block; position: absolute; top: ' + COVER_PICTURE_TOP_PIXELS + 'px; right: ' + COVER_PICTURE_RIGHT_PIXELS + 'px;">';
  return slide.slice(0, pictureStart) + picture + slide.slice(pictureEnd);
}
// The cover's title is set smaller than in the pitch deck, so it stands clear of the scroll beside it.
const COVER_TITLE_OLD_SIZE = 'font-size: 140px; font-weight: 600;';
const COVER_TITLE_FONT_PIXELS = 108;
function withSmallerCoverTitle(slide) {
  if (slide.split(COVER_TITLE_OLD_SIZE).length !== 2) throw new Error('The cover title is no longer 140px.');
  // The title keeps its two lines, broken after "of".
  if (slide.split('>Glimpses of This Century</div>').length !== 2) throw new Error('The cover title has changed.');
  return slide.replace(COVER_TITLE_OLD_SIZE, 'font-size: ' + COVER_TITLE_FONT_PIXELS + 'px; font-weight: 600;').replace('>Glimpses of This Century</div>', '>Glimpses of<br>This Century</div>');
}
// Barr's chart: the pitch deck's pictures of it were small and soft. They give way to the jacket as scanned in
// MoMA's own copy of the 1936 catalogue (slides/barr_jacket.jpg) and a detail of it around the Machine Esthetic box
// (slides/barr_machine_esthetic.jpg). Each stands in the place and at the size of the picture it replaces.
function withPictureReplaced(slide, pictureNumber, pictureFileName) {
  let pictureStart = -1;
  for (let found = 0; found < pictureNumber; found++) pictureStart = slide.indexOf('<img ', pictureStart + 1);
  const sourceStart = slide.indexOf('src="data:', pictureStart) + 'src="'.length;
  const sourceEnd = slide.indexOf('"', sourceStart);
  if (pictureStart < 0 || sourceStart < pictureStart) throw new Error('No picture ' + pictureNumber + ' on the slide.');
  const pictureBytes = filesystem.readFileSync(path.join(path.dirname(engineSheetPath), pictureFileName));
  return slide.slice(0, sourceStart) + 'data:image/jpeg;base64,' + pictureBytes.toString('base64') + slide.slice(sourceEnd);
}
// The detail of Barr's chart stands without a frame: no border line and no coloured ground behind it, filling its place.
const BARR_DETAIL_OLD_FRAME = 'object-fit: contain; background-color: rgb(243, 233, 201); border-width: 2px; border-style: solid; border-color: rgb(27, 24, 20);';
function withoutPictureBorder(slide) {
  if (slide.split(BARR_DETAIL_OLD_FRAME).length !== 2) throw new Error('The detail of the chart no longer has its frame.');
  return slide.replace(BARR_DETAIL_OLD_FRAME, 'object-fit: cover;');
}
const slides = KEPT_PITCH_SLIDE_NUMBERS.map(function (slideNumber) {
  const slide = pitchSlides[slideNumber - 1];
  return slideNumber === 1 ? withCoverPicture(withCoverTextBlock(withSmallerCoverTitle(slide)).replace(COVER_OLD_WORDS, COVER_NEW_WORDS).replace(COVER_OLD_AUTHORS, '>' + authorsMarkup + '<'))
    : slideNumber === 3 ? withPictureReplaced(slide, 1, 'barr_jacket.jpg') : slideNumber === 4 ? withoutPictureBorder(withPictureReplaced(slide, 1, 'barr_machine_esthetic.jpg')) : slide;
});
// The engine sheet is set into the slide itself. Its style rules are narrowed to the sheet, so they touch nothing else
// in the deck: every selector gets the sheet's class in front, and the rules for the page around it are left out.
const engineSheetStyle = engineSheet.slice(engineSheet.indexOf('<style>') + '<style>'.length, engineSheet.indexOf('</style>'));
const narrowedStyle = engineSheetStyle.replace(/([^{}]+){([^{}]*)}/g, function (rule, selectorList, declarations) {
  const selectors = selectorList.split(',').map(function (selector) { return selector.trim(); }).filter(function (selector) { return selector !== 'html' && selector !== 'body'; });
  if (!selectors.length) return '';
  return selectors.map(function (selector) {
    return selector === ':root' || selector === '.slide' ? '.engine-sheet' : '.engine-sheet ' + selector;
  }).join(', ') + ' {' + declarations + '} ';
});
const engineSheetBodyStart = engineSheet.indexOf('>', engineSheet.indexOf('<div class="slide" id="slide"')) + 1;
const engineSheetBody = engineSheet.slice(engineSheetBodyStart, engineSheet.lastIndexOf('</div>', engineSheet.indexOf('<script>')));
const engineSheetFonts = '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Jost:ital,wght@0,400;0,500;0,600;1,400;1,600&family=Oswald:wght@500;600&display=swap">';
slides.push(slideOf('What the engine holds', 'The engine behind the futures: the tech tree, the roles with their figures, and the event log.',
  engineSheetFonts + '<style>' + narrowedStyle + '</style><div class="engine-sheet" style="position: absolute; inset: 0;">' + engineSheetBody + '</div>'));
const OSWALD = 'font-family: Oswald, ui-sans-serif, system-ui, sans-serif;';
const JOST = 'font-family: Jost, Arial, ui-sans-serif, system-ui, sans-serif;';
function closingLink(address, words) {
  return '<a href="' + escapeAttribute(address) + '" target="_blank" rel="noopener" style="' + JOST + ' font-size: 56px; font-weight: 500; color: rgb(184, 38, 28); text-decoration: underline; text-decoration-thickness: 2px; text-underline-offset: 12px; align-self: flex-start; display: block; line-height: 1.2; margin-bottom: 40px;">' + words + '</a>';
}
slides.push(slideOf('Run the page, watch the video', 'Two links: the page itself, and the video demo.',
  '<div style="position: absolute; inset: 0; box-sizing: border-box; padding: 128px; display: flex; flex-direction: column; justify-content: center;">'
  + '<div style="' + OSWALD + ' font-size: 24px; font-weight: 500; letter-spacing: 5.3px; text-transform: uppercase; color: rgb(184, 38, 28); margin-bottom: 24px;">Speculative Generator · a future-history machine</div>'
  + '<div role="heading" aria-level="1" style="' + OSWALD + ' font-size: 140px; font-weight: 600; line-height: 1; letter-spacing: 1.4px; text-transform: uppercase; color: rgb(27, 24, 20); margin-bottom: 72px;">Glimpses of This Century</div>'
  + closingLink(pageAddress, 'Run the page') + closingLink(highlightVideoAddress, 'Watch the video demo')
  + '</div>'));

const numberedSlides = slides.map(function (slide, slideIndex) {
  return slide.replace(/ id="\d+"/, ' id="' + (slideIndex + 1) + '"').replace(/aria-label="Slide \d+ of \d+"/, 'aria-label="Slide ' + (slideIndex + 1) + ' of ' + slides.length + '"');
});
filesystem.writeFileSync(outputPath, deckHead + numberedSlides.join('\n') + deckTail);
console.log('wrote ' + outputPath + ', ' + slides.length + ' slides');
