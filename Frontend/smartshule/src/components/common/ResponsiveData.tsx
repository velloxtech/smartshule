import React from 'react';

type TableProps=React.HTMLAttributes<HTMLDivElement>&{minWidth?:string;children:React.ReactNode};
/** Preserve table semantics; scroll the data region, never the application. */
export function ResponsiveTable({children,minWidth='40rem',className='',style,...props}:TableProps){
 return <div role="region" aria-label="Data table, scroll horizontally for more columns" tabIndex={0} {...props} className={`ui-table-scroll ${className}`} style={{'--ui-table-min-width':minWidth,...style} as React.CSSProperties}>{children}</div>;
}
type CollectionProps<T>={items:readonly T[];itemKey:(item:T)=>React.Key;label:string;renderCard:(item:T)=>React.ReactNode;children:React.ReactNode};
/** Both presentations consume the same authorized data and callbacks. */
export function ResponsiveCollection<T>({items,itemKey,label,renderCard,children}:CollectionProps<T>){
 return <><ul aria-label={label} className="ui-mobile-data-list space-y-3 lg:hidden">{items.map(item=><li key={itemKey(item)} className="ui-data-card">{renderCard(item)}</li>)}</ul><div className="ui-desktop-data-table hidden lg:block">{children}</div></>;
}
export function ResponsiveToolbar({className='',...props}:React.HTMLAttributes<HTMLDivElement>){return <div {...props} className={`ui-toolbar ${className}`}/>;}
export function StatusBadge({className='',...props}:React.HTMLAttributes<HTMLSpanElement>){return <span {...props} className={`ui-status-badge ${className}`}/>;}
