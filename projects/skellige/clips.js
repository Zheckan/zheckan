// The stills give the result even with reduced motion. Each recording plays once.
const autoplay = !matchMedia('(prefers-reduced-motion: reduce)').matches
for (const clip of document.querySelectorAll('.clip')) {
  const img = clip.querySelector('img')
  function play() {
    img.src = clip.dataset.clip
    clip.querySelector('span').textContent = 'Replay recording'
  }
  clip.onclick = play
  if (autoplay) {
    const observer = new IntersectionObserver(entries => {
      if (!entries.some(entry => entry.isIntersecting)) return
      observer.disconnect()
      play()
    }, { threshold: .6 })
    observer.observe(clip)
  }
}
