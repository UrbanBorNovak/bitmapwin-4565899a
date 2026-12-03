/** Static 2D specialization of greedy-mesher 1.0.3, Mikola Lysenko (MIT).
 * Generated from upstream compiler; typed-array pool replaced with local allocation.
 * No eval, Node globals or Buffer dependency in browser workers. See greedy-mesher.LICENSE. */
export default function greedyMesher2d_ord0s1(array,opt0){var data=array.data,offset=array.offset,shape=array.shape,stride=array.stride
var stride0=stride[0]|0,shape0=shape[0]|0
var astep0=stride0|0
var vstep0=1
var i0=0,j0=0,k0=0,ustep0=vstep0|0,bstep0=astep0|0
var stride1=stride[1]|0,shape1=shape[1]|0
var astep1=(stride1-stride0*shape0)|0
var vstep1=(vstep0*shape0)|0
var i1=0,j1=0,k1=0,ustep1=vstep1|0,bstep1=astep1|0
var a_ptr=offset>>>0,b_ptr=0,u_ptr=0,v_ptr=0,i=0,d=0,val=0,oval=0
var count=shape0*shape1
var visited=new Uint8Array(count)
for(;i<count;++i){visited[i]=0}
for(i1=0;i1<shape1;++i1){
for(i0=0;i0<shape0;++i0){
if(!visited[v_ptr]){
val=data[a_ptr]
if(val!==0){
oval = val
u_ptr=v_ptr+vstep0
b_ptr=a_ptr+stride0
j0_loop: for(j0=1+i0;j0<shape0;++j0){
if(visited[u_ptr]) { break j0_loop; }
val=data[b_ptr]
if(val === 0 || val !== oval){ break j0_loop; }
++u_ptr
b_ptr+=stride0
}
d=j0-i0
ustep1=(vstep1-vstep0*d)|0
bstep1=(stride1-stride0*d)|0
u_ptr=v_ptr+vstep1
b_ptr=a_ptr+stride1
j1_loop: for(j1=1+i1;j1<shape1;++j1){
for(k0=i0;k0<j0;++k0){
if(visited[u_ptr]) { break j1_loop; }
val=data[b_ptr]
if(val === 0 || val !== oval){ break j1_loop; }
++u_ptr
b_ptr+=stride0
}
u_ptr+=ustep1
b_ptr+=bstep1
}
u_ptr=v_ptr
for(k1=i1;k1<j1;++k1){
for(k0=i0;k0<j0;++k0){
visited[u_ptr++]=1
}
u_ptr+=ustep1
}
opt0.push([i0,i1,j0,j1,oval])
}
}
++v_ptr
a_ptr+=astep0
}
a_ptr+=astep1
}
}
