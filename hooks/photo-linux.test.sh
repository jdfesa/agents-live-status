# Checks photo-linux.sh with real files. Usage: bash hooks/photo-linux.test.sh
here=$(dirname "$(realpath "$0")")
im=$(command -v magick || command -v convert) || { echo 'ImageMagick is missing'; exit 1; }
dir=$(mktemp -d) || exit 1
trap 'rm -rf "$dir"' EXIT
cd "$dir" || exit 1
mkdir -p node_modules .git
"$im" -size 1920x1080 plasma:fractal png:busy.png
"$im" -size 800x600 xc:red jpeg:- >'$(touch ran) `touch ran` %d [0].JPG'
"$im" -size 640x480 xc:blue jpeg:wrong-name.png
"$im" -size 512x512 xc:gray png:texture.png
"$im" -size 800x600 xc:gray png:node_modules/hidden.png
"$im" -size 100x100 xc:gray png:icon.png
cp busy.png $'new\nline.png'
: >empty.png
touch -d '2020-01-01' busy.png
touch -d '2021-01-01' wrong-name.png
out=$(bash "$here/photo-linux.sh" . once)
fails=0
check() { if [[ $2 == "$3" ]]; then echo "(pass) $1"; else echo "(fail) $1: got '$2', not '$3'"; fails=1; fi; }
check 'only pictures to look at are sent' "$(grep -c '^PICTURE' <<<"$out")" 3
check 'the newest is listed first, a wrong extension does no harm' \
  "$(grep '^LIST' <<<"$out" | tr '\t' '\n' | tail -n +2 | sed 's/|.*//; s/.*\///' | paste -sd,)" '$(touch ran) `touch ran` %d [0].JPG,wrong-name.png,busy.png'
check 'the size told is the own one' "$(grep 'busy.png' <<<"$out" | grep '^PICTURE' | cut -f4,5)" $'1920\t1080'
check 'each is a PNG, small enough to be drawn' "$(grep '^PICTURE' <<<"$out" | awk -F'\t' '$6 ~ /^iVBOR/ && length($6) <= 128000' | wc -l)" 3
check 'nothing in a name is run' "$(find . -name ran | wc -l)" 0
exit $fails
