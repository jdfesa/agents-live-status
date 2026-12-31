# Linux's photo.sh: finds the newest pictures of the project and writes each, made small, as one line of output:
#   PICTURE <tab> path <tab> time in ms <tab> width <tab> height <tab> PNG as base64
# and then, whenever it changed, which ones there are, the newest first:
#   LIST <tab> path|time <tab> path|time ...
# A PNG, since a terminal draws nothing else. Needs ImageMagick, 7 or 6; without it there are no pictures.
# Runs until the panel ends it, or until the program that started it is gone.
# Usage: bash photo-linux.sh <folder> [once]
export LC_ALL=C

root=$(realpath -- "$1") || exit 1
once=${2:-}
every=5
keep=12
# The desktop app draws a picture within a drawing of at most 131072 characters.
most=125000

if command -v magick >/dev/null; then shrink=(magick) measure=(magick identify)
elif command -v convert >/dev/null; then shrink=(convert) measure=(identify)
else exit 0; fi

pruned=(-name '.*')
for name in Binaries Intermediate DerivedDataCache node_modules site-packages Content Engine Cooked StagedBuilds Config ShaderDebugInfo Shaders Autosaves Logs Crashes Temp; do
  pruned+=(-o -iname "$name")
done

trap 'kill $! 2>/dev/null; exit 0' INT TERM HUP
renice -n 10 $$ >/dev/null 2>&1

# Keyed by file names, which can hold anything: only ever `${sent[$key]}`, since `unset`, `-v` and `(( ))` would run a `$(...)` in one.
declare -A sent material
told=''

# Sets w, h and data; fails where it is no picture to look at. One still being written has a new time later, and so another try.
# ImageMagick gets the bytes and their kind, never the name: it would read more into both.
read_small() {
  local file=$1 kind to
  case $(head -c 3 -- "$file" 2>/dev/null | base64) in
    iVBO) kind=png ;;
    /9j/) kind=jpeg ;;
    *) return 1 ;;
  esac
  read -r w h < <("${measure[@]}" -ping -format '%w %h\n' "$kind:-" <"$file" 2>/dev/null) || return 1
  # Icons and textures (square, a power of two) are material, not pictures to look at.
  (( w >= 320 && h >= 160 && (w != h || (w & (w - 1)) != 0) )) || return 1
  for to in 960 720 540 400 280; do
    data=$("${shrink[@]}" "$kind:-" -strip -resize "${to}x${to}>" -colors 256 png8:- <"$file" 2>/dev/null | base64 -w0)
    [[ -n $data ]] || return 1
    (( ${#data} <= most )) && return 0
  done
  return 1
}

while :; do
  began=$SECONDS
  list=()
  fresh=0
  # Newest first. Links are not followed.
  while IFS= read -r -d '' line; do
    (( ${#list[@]} >= keep )) && break
    stamp=${line%%$'\t'*}
    file=${line#*$'\t'}
    # A tab or a new line in a name would break the line apart.
    [[ $file == *[[:cntrl:]]* ]] && continue
    part=${stamp#*.}
    ms=${stamp%.*}${part:0:3}
    key="$file|$ms"
    [[ -n ${material[$key]} ]] && continue
    if [[ -z ${sent[$key]} ]]; then
      # A few each round: many new ones at once must not hold up the computer.
      (( fresh >= 4 )) && continue
      read_small "$file" || { material[$key]=1; continue; }
      printf 'PICTURE\t%s\t%s\t%s\t%s\t%s\n' "$file" "$ms" "$w" "$h" "$data" || exit 0
      sent[$key]=1
      (( ++fresh ))
    fi
    list+=("$key")
  done < <(find "$root" -mindepth 1 \( -type d \( "${pruned[@]}" \) -prune \) -o \( -type f \( -iname '*.png' -o -iname '*.jpg' -o -iname '*.jpeg' \) -printf '%T@\t%p\0' \) 2>/dev/null | sort -zrn)
  now=$(IFS=$'\t'; printf %s "${list[*]}")
  if [[ $now != "$told" ]]; then
    printf 'LIST\t%s\n' "$now" || exit 0
    told=$now
    # The panel forgets what is not listed: that is sent again, should it come back.
    sent=()
    for key in "${list[@]}"; do sent[$key]=1; done
  fi
  [[ -n $once ]] && break
  kill -0 "$PPID" 2>/dev/null || break
  # A large folder is looked through less often: the search is to take a tenth of the time at most.
  pause=$(( (SECONDS - began) * 10 ))
  (( pause > 120 )) && pause=120
  (( pause < every )) && pause=$every
  (( fresh >= 4 )) && pause=1
  # Waited for, so that the panel's end is heard at once.
  sleep "$pause" >/dev/null 2>&1 &
  wait $!
done
