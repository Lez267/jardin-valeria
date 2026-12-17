export function renderWithContext(context, draw) {
 const check=()=>{if(context.isContextLost())throw new Error('Se perdió el contexto gráfico. El render se detuvo para evitar guardar fotogramas negros. Reinicia el renderizador antes de volver a intentar.')}
 check()
 draw()
 context.finish()
 check()
}
