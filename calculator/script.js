function display(value) {
    document.getElementById("result").value += value
}
function clearData() {
    document.getElementById("result").value = ''
}
function backspace() {
    document.getElementById("result").value= document.getElementById("result").value.slice(0,-1)
}
function calc() {
    document.getElementById("result").value= eval(document.getElementById("result").value)
}