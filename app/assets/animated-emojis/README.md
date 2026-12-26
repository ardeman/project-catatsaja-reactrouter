# Animated emojis

[Noto Animated Emoji](https://googlefonts.github.io/noto-emoji-animation/) by Google, licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/legalcode) (stated on the [Google Developers Blog](https://developers.googleblog.com/updates-to-emoji-new-characters-new-animation-new-color-customization-and-more/)). The licence asks for credit: keep the line on the About page.

Changed from the originals: resized from 512 to 160 pixels, every other frame dropped (each kept frame shows for both), and compressed again as animated WebP (quality 50).

A file is named after the emoji's code points in hex, joined by `_`, without `fe0f`. The originals are at `https://fonts.gstatic.com/s/e/notoemoji/latest/<code points>/512.webp`. An emoji in `cardEmojiGroups` without a file here has no animated version and stays still.
