const slider = document.querySelector('.wing-study input')
slider.oninput = () => {
  slider.previousElementSibling.style.maskPosition = slider.value * 20 + '% 0'
  slider.nextElementSibling.textContent = '0' + (slider.valueAsNumber + 1) + ' / 06'
}
