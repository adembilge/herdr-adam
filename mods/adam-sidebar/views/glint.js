// ADAM: the glint on a working agent's name, as in the Kanso layout: three windows of the name, wide and
// faint to narrow and bright, slide across it while their copy of the text slides the other way, so the
// lit letters stay in place and only the light moves. Adapted from kanso's ui-glint.js (Apache-2.0,
// jlopezlira/herdr-kanso). Names side by side glint at different paces.
import { div } from "gpui-kit";
import { h_flex } from "gpui-base";

const RUN = 240; // how far a window travels, in pixels
const BASE_MS = 2200;
const STAGGER_MS = 160;
const PACES = 7;
const WINDOWS = [[44, 0.35], [26, 0.6], [12, 1]]; // width, strength

const paceOf = (seed) => BASE_MS + ([...seed].reduce((sum, ch) => sum + ch.charCodeAt(0), 0) % PACES) * STAGGER_MS;

const lit = (text, c, period) => ([width, strength]) =>
  div()
    .absolute()
    .top_0()
    .bottom_0()
    .w(width)
    .overflow_hidden()
    .opacity(strength)
    .loop("left", { from: -width, to: RUN, period, easing: "linear" })
    .child(
      div()
        .absolute()
        .top_0()
        .whitespace_nowrap()
        .text_color(c.text)
        .child(text)
        .loop("left", { from: width, to: -RUN, period, easing: "linear" }),
    );

/** `c`: { text, muted }, the lit letters and the resting ones. `seed`: anything stable, to set the pace. */
export const glint = (text, c, seed = "") =>
  h_flex()
    .min_w(0)
    .items_center()
    .child(
      div()
        .relative()
        .min_w(0)
        .flex_shrink_1()
        .overflow_hidden()
        .child(div().truncate().text_color(c.muted).child(text))
        .children(WINDOWS.map(lit(text, c, paceOf(seed)))),
    );
